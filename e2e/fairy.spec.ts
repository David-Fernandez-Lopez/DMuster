import { readFileSync } from "node:fs";
import { join } from "node:path";

import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { ANNOUNCEMENT_KEYS } from "../src/lib/fairy/announcements";
import { campaignPath } from "./campaigns";
import { e2eExecute } from "./db";
import { E2E_PASSWORD } from "./env";
import { signIn } from "./signIn";

// FA-01 · the companion fairy: off for the seeded accounts, switched on from Perfil, perched on a landmark, gone for a while
// when pressed, still on the logo under reduced motion, and gone again when switched off.
// FA-02 · Nat's announcements: a «!» and a button she can be reached by with the keyboard, a bubble that Escape puts off,
// «Entendido» that marks it read for good, and «Ver» that takes you to its screen, where she sits on its perch.
// FA-03 · her remarks: she sits on an open panel, and logging a critical gets one of its lines while she keeps still.
// Signs in as David, whom no other spec uses, so turning her on never reaches another test. The seed creates him on the day
// it runs, after FA-02 shipped, so he is a newcomer: he gets the introduction and then the basics.
test.setTimeout(240_000); // pages compile on first visit in the dev server

const FAIRY = "[data-fairy]";

/** Her lines for a logged critical, in Spanish, as patterns (`{{name}}` and `{{skill}}` stand for anything). */
const CRITICAL_LINES: RegExp[] = Object.values(
  JSON.parse(readFileSync(join(__dirname, "../src/i18n/locales/es.json"), "utf8")).fairy.quips.rollCritical as Record<string, string>,
).map((line) => {
  const escaped = line.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{\\\{\w+\\\}\\\}/g, ".+");
  return new RegExp(`^${escaped}$`);
});
const DAVID = "david@e2e.test";

/**
 * Sets which of Nat's announcements David has already read: none, or all of them (so she has nothing to say).
 *
 * @param {"none" | "all"} read
 */
function setRead(read: "none" | "all"): void {
  // Fixed SQL: the email and the catalogue keys are constants of this file and the catalogue (`[a-z0-9-]` only).
  const user = `(SELECT id FROM users WHERE email = '${DAVID}')`;
  const rows = ANNOUNCEMENT_KEYS.map((key) => `(${user}, '${key}')`).join(", ");
  e2eExecute(
    `DELETE FROM announcements_seen WHERE userId = ${user};` +
      (read === "all" ? ` INSERT INTO announcements_seen (userId, \`key\`) VALUES ${rows};` : ""),
  );
}

/**
 * Flips the «Hada acompañante» switch to the wanted state on /profile and waits for the server action to settle.
 *
 * @param {Page} page
 * @param {boolean} on
 */
async function setFairy(page: Page, on: boolean): Promise<void> {
  await page.goto("/profile");
  const toggle = page.getByRole("switch", { name: "Hada acompañante" });
  await expect(toggle).toBeVisible({ timeout: 90_000 });
  if ((await toggle.isChecked()) !== on) {
    await toggle.click();
  }
  await expect(toggle).toBeChecked({ checked: on });
  // The action revalidates the layout: wait until the fairy follows the switch.
  await expect(page.locator(FAIRY)).toHaveCount(on ? 1 : 0, { timeout: 15_000 });
}

/**
 * Runs axe and returns the serious and critical violations.
 *
 * @param {Page} page
 * @param {string[]} [only] - Selectors to limit the scan to. While the bubble is open it covers part of the page, and axe
 *   would read the covered text against the bubble's background; the page itself is checked with no bubble.
 * @returns {Promise<string[]>}
 */
async function blockingViolations(page: Page, only: string[] = []): Promise<string[]> {
  const builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("nextjs-portal");
  for (const selector of only) builder.include(selector);
  const results = await builder.analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((node) => `${node.target.join(" ")} ${node.failureSummary ?? ""}`).join(" | ")}`);
}

test.describe("the companion fairy", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("is switched on from Perfil, perches, can be shooed and switched off", async ({ page }) => {
    setRead("all");
    await signIn(page, DAVID, E2E_PASSWORD);
    await expect(page.locator(FAIRY)).toHaveCount(0);

    try {
      await setFairy(page, true);
      await page.goto("/");
      const fairy = page.locator(FAIRY);
      // Nothing to say: purely decorative.
      await expect(fairy).toHaveAttribute("aria-hidden", "true");
      await expect(fairy).not.toHaveAttribute("data-news");

      // She arrives (first visit about 3 s after load) and, after a flight and maybe a wander or a chase, sits on a perch.
      await expect(fairy).toHaveAttribute("data-mode", "perched", { timeout: 60_000 });
      await expect(fairy).not.toHaveAttribute("data-perch", "");
      expect(await blockingViolations(page)).toEqual([]);

      // A press sends her away.
      await page.locator(".dm-fairy-body").click();
      await expect(fairy).toHaveAttribute("data-mode", "away", { timeout: 10_000 });
    } finally {
      await setFairy(page, false);
    }
    await page.goto("/");
    await expect(page.locator(FAIRY)).toHaveCount(0);
  });

  test("keeps still on the logo under reduced motion", async ({ page }) => {
    setRead("all");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signIn(page, DAVID, E2E_PASSWORD);

    try {
      await setFairy(page, true);
      await page.goto("/");
      const fairy = page.locator(FAIRY);
      await expect(fairy).toHaveAttribute("data-mode", "perched", { timeout: 30_000 });
      await expect(fairy).toHaveAttribute("data-perch", "logo");

      const first = await fairy.evaluate((node) => (node as HTMLElement).style.transform);
      await page.waitForTimeout(1500);
      expect(await fairy.evaluate((node) => (node as HTMLElement).style.transform)).toBe(first);

      // Beside the wordmark: her seat is inside the bar.
      const seat = await fairy.boundingBox();
      const bar = await page.locator("header").first().boundingBox();
      expect(seat && bar && seat.y + seat.height / 2 <= bar.y + bar.height).toBe(true);
    } finally {
      await setFairy(page, false);
    }
  });

  test("brings her news: reached by keyboard, put off, read, and shown on its screen", async ({ page }) => {
    setRead("none");
    await signIn(page, DAVID, E2E_PASSWORD);

    try {
      await setFairy(page, true);
      await page.goto("/");
      const fairy = page.locator(FAIRY);
      const nat = page.getByRole("button", { name: "Nat tiene una novedad" });
      const bubble = page.getByRole("dialog");

      // The introduction: the «!», and she waits on the logo.
      await expect(fairy).toHaveAttribute("data-news", "");
      await expect(fairy).toHaveAttribute("data-perch", "logo", { timeout: 60_000 });

      // The keyboard reaches her and opens the bubble; it is axe-clean.
      await nat.focus();
      await page.keyboard.press("Enter");
      await expect(bubble).toBeVisible();
      await expect(bubble.getByRole("heading", { name: "¡Hola, hola!" })).toBeVisible();
      await expect(bubble).toContainText("Nathaira Veinnatura, Primera de su Nombre");
      await expect(bubble).toContainText("puedes llamarme Nat");
      // A newcomer: the introduction and the three basics.
      await expect(bubble).toContainText("1 de 4");
      expect(await blockingViolations(page, [FAIRY, ".dm-fairy-bubble"])).toEqual([]);

      // Escape puts it off for this session: the next one is the calendar's, explained on the calendar's frame.
      await page.keyboard.press("Escape");
      await expect(bubble).toBeHidden();
      await expect(fairy).toHaveAttribute("data-perch", "calendar-frame", { timeout: 30_000 });

      // «Entendido» marks it read for good: after a reload the next one comes (the introduction is still put off).
      await nat.click();
      await expect(bubble.getByRole("heading", { name: "El calendario" })).toBeVisible();
      await expect(bubble).toContainText("2 de 4");
      // The bubble closes at once (optimistic): wait for the server action before reloading.
      await Promise.all([
        page.waitForResponse((response) => response.request().method() === "POST" && "next-action" in response.request().headers()),
        bubble.getByRole("button", { name: "Entendido" }).click(),
      ]);
      await expect(bubble).toBeHidden();
      await page.reload();
      await expect(fairy).toHaveAttribute("data-news", "", { timeout: 30_000 });
      await expect(fairy).toHaveAttribute("data-mode", "perched", { timeout: 60_000 });
      await nat.click();
      await expect(bubble.getByRole("heading", { name: "Tu disponibilidad" })).toBeVisible();

      // «Ver» takes you to its screen, where she sits on the perch she was talking about.
      await bubble.getByRole("link", { name: "Responder días" }).click();
      await page.waitForURL("**/availability");
      await expect(fairy).toHaveAttribute("data-perch", "page-header", { timeout: 30_000 });
    } finally {
      await setFairy(page, false);
      setRead("all");
    }
  });

  test("sits on an open panel and comments on a logged critical, keeping still while she talks", async ({ page }) => {
    setRead("all");
    await signIn(page, DAVID, E2E_PASSWORD);

    try {
      await setFairy(page, true);
      // CyberPunk: David plays it and no other spec reads its rolls; the roll is undone at the end.
      await page.goto(`${await campaignPath(page, "CyberPunk")}/rolls`);
      const fairy = page.locator(FAIRY);
      await expect(fairy).toHaveAttribute("data-mode", "perched", { timeout: 60_000 });

      await page.getByRole("button", { name: /^Anotar crítico de / }).first().click();
      const panel = page.getByRole("dialog");
      await expect(fairy).toHaveAttribute("data-perch", "panel", { timeout: 30_000 });
      await expect(fairy).toHaveAttribute("data-mode", "perched", { timeout: 30_000 });
      expect(await blockingViolations(page, [FAIRY])).toEqual([]);

      await panel.getByRole("combobox", { name: "Habilidad o condición" }).fill("Personalizado");
      await panel.locator('[role="option"]').filter({ hasText: "Personalizado" }).first().click();
      await panel.getByRole("textbox").last().fill("Nat e2e");
      await panel.getByRole("button", { name: /^Anotar crítico de / }).click();
      await expect(panel).toBeHidden({ timeout: 90_000 });

      // One of the critical's lines, beside her, hidden from screen readers.
      const quip = page.locator(".dm-fairy-quip");
      await expect(quip).toBeVisible();
      await expect(quip).toHaveAttribute("aria-hidden", "true");
      const said = (await quip.textContent())?.trim() ?? "";
      expect(CRITICAL_LINES.some((line) => line.test(said))).toBe(true);

      // She keeps still while she talks, although the panel she sat on is gone (after her lap of honour, if the line was
      // that one: the loop ends where it began).
      await expect(fairy).not.toHaveAttribute("data-mode", "flying", { timeout: 5_000 });
      const before = await fairy.evaluate((node) => (node as HTMLElement).style.transform);
      await page.waitForTimeout(1000);
      expect(await fairy.evaluate((node) => (node as HTMLElement).style.transform)).toBe(before);

      // The remark goes away on its own.
      await expect(quip).toHaveCount(0, { timeout: 10_000 });
    } finally {
      // Take the roll back (the toast may already be gone: then delete it here).
      const undo = page.getByRole("button", { name: "Deshacer" });
      if (await undo.isVisible().catch(() => false)) await undo.click();
      e2eExecute("DELETE FROM dice_events WHERE detail = 'Nat e2e';");
      await setFairy(page, false);
    }
  });
});
