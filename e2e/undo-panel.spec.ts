import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Locator, type Page } from "@playwright/test";

import { campaignPath } from "./campaigns";
import { storageStatePath } from "./env";

// RW-12 · the Undo toast (answers, rolls) and the panel (a bottom sheet on a phone, centred on desktop).
test.setTimeout(240_000); // pages compile on first visit in the dev server

/**
 * Fails on serious or critical axe violations inside a selector.
 *
 * @param {Page} page - Page to check.
 * @param {string} include - Selector to limit the check to.
 * @returns {Promise<void>}
 */
async function expectNoBlockingViolations(page: Page, include: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    // Known and not the panel's: in Pergamino the "Tal vez" pill (`text-t` on `bg-t-soft`) is ~2:1. The state
    // tokens' contrast is the final accessibility pass (RW-35); the panel itself is held to the rest.
    .exclude(".bg-t-soft")
    .include(include)
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
}

/**
 * The name of the answer a day card has pressed, or null while it is unanswered.
 *
 * @param {Locator} card - The day's card.
 * @returns {Promise<string | null>} The pressed button's name.
 */
async function pressedAnswer(card: Locator): Promise<string | null> {
  const pressed = card.getByRole("button", { pressed: true });
  return (await pressed.count()) > 0 ? ((await pressed.first().getAttribute("aria-label")) ?? null) : null;
}

test.describe("the Undo toast for answers", () => {
  test.use({ storageState: storageStatePath("ana"), viewport: { width: 1280, height: 900 } });

  test("one toast at a time, and Undo puts the previous answer back on the server", async ({ page }) => {
    await page.goto("/availability");
    await page.getByRole("button", { name: "Todas", exact: true }).click();
    const cards = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Tal vez", exact: true }) });
    const first = cards.nth(0);
    const second = cards.nth(1);

    const firstBefore = await pressedAnswer(first);
    const secondBefore = await pressedAnswer(second);
    const firstChoice = firstBefore === "Tal vez" ? "No" : "Tal vez";
    const secondChoice = secondBefore === "Tal vez" ? "No" : "Tal vez";

    await first.getByRole("button", { name: firstChoice, exact: true }).click();
    const toast = page.getByRole("status").filter({ hasText: "Respuesta guardada" });
    await expect(toast).toContainText(firstChoice);
    await expect(page.getByRole("button", { name: "Deshacer" })).toHaveCount(1);

    // A second answer replaces the toast: never two on screen.
    await second.getByRole("button", { name: secondChoice, exact: true }).click();
    await expect(toast).toContainText(secondChoice);
    await expect(page.getByRole("button", { name: "Deshacer" })).toHaveCount(1);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(page.getByRole("button", { name: "Deshacer" })).toHaveCount(0);
    await expect.poll(() => pressedAnswer(second)).toBe(secondBefore);

    // The server agrees after a reload: the second day is as it was, the first keeps its new answer.
    await page.reload();
    await page.getByRole("button", { name: "Todas", exact: true }).click();
    const reloaded = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Tal vez", exact: true }) });
    await expect.poll(() => pressedAnswer(reloaded.nth(1))).toBe(secondBefore);
    await expect.poll(() => pressedAnswer(reloaded.nth(0))).toBe(firstChoice);

    // Put the first day back as it was.
    await reloaded.nth(0).getByRole("button", { name: firstBefore ?? firstChoice, exact: true }).click();
    await expect.poll(() => pressedAnswer(reloaded.nth(0))).toBe(firstBefore);
  });

  test("the toast passes axe in both themes", async ({ page }) => {
    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/availability");
      await page.getByRole("button", { name: "Todas", exact: true }).click();
      const card = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Tal vez", exact: true }) }).nth(2);
      const before = await pressedAnswer(card);
      await card.getByRole("button", { name: before === "No" ? "Tal vez" : "No", exact: true }).click();
      const undo = page.getByRole("button", { name: "Deshacer" });
      await expect(undo).toBeVisible();
      await undo.hover(); // hovering holds the countdown, so the toast is still there while axe runs
      await expectNoBlockingViolations(page, '[role="status"]');
      await undo.click();
    }
  });
});

test.describe("the Undo toast for rolls", () => {
  test.describe("logging", () => {
    test.use({ storageState: storageStatePath("ana"), viewport: { width: 1280, height: 900 } });

    test("a new roll can be taken back, and is gone after a reload", async ({ page }) => {
      await page.goto(`${await campaignPath(page, "Academia")}/rolls`);
      const items = page.locator("[data-roll-list] > li");
      const before = await items.count();

      await page.getByRole("button", { name: /^Anotar crítico de/ }).first().click();
      const panel = page.getByRole("dialog");
      await expect(panel).toBeVisible();
      await panel.getByLabel("Habilidad o condición").click();
      // `[role="option"]` is the combobox's own list (a bare getByRole would also match the selects' <option>s).
      // The list opens inside the panel's own scroll, not clipped by it.
      const list = panel.getByRole("listbox");
      await expect(list).toBeVisible();
      expect(await list.evaluate((el) => el.scrollHeight <= el.clientHeight || getComputedStyle(el).overflowY === "auto")).toBe(true);
      await panel.locator('[role="option"]').first().click();
      await panel.getByRole("button", { name: /^Anotar (crítico|pifia) de/ }).click();

      await expect(panel).toBeHidden({ timeout: 90_000 });
      await expect(page.getByRole("status").filter({ hasText: "Anotado" })).toBeVisible();
      await expect(items).toHaveCount(before + 1);

      await page.getByRole("button", { name: "Deshacer" }).click();
      await expect(items).toHaveCount(before, { timeout: 30_000 });
      await page.reload();
      await expect(items).toHaveCount(before);
    });
  });

  test.describe("deleting", () => {
    test.use({ storageState: storageStatePath("paola"), viewport: { width: 1280, height: 900 } });

    test("the entry hides at once, Undo brings it back, and without Undo it is deleted when the toast ends", async ({ page }) => {
      await page.goto(`${await campaignPath(page, "Academia")}/rolls`);
      const items = page.locator("[data-roll-list] > li");
      const before = await items.count();
      expect(before).toBeGreaterThan(1);

      await items.first().getByRole("button", { name: /^Acciones de la tirada/ }).click();
      await page.getByRole("menuitem", { name: "Eliminar" }).click();
      await expect(items).toHaveCount(before - 1);
      await expect(page.getByRole("status").filter({ hasText: "Tirada borrada" })).toBeVisible();
      await page.getByRole("button", { name: "Deshacer" }).click();
      await expect(items).toHaveCount(before);
      await page.reload();
      await expect(items).toHaveCount(before); // nothing was ever deleted on the server

      await items.first().getByRole("button", { name: /^Acciones de la tirada/ }).click();
      await page.getByRole("menuitem", { name: "Eliminar" }).click();
      await expect(items).toHaveCount(before - 1);
      // The toast ends by itself after about five seconds and only then is the entry deleted.
      await expect(page.getByRole("button", { name: "Deshacer" })).toHaveCount(0, { timeout: 15_000 });
      // The DELETE may still be compiling in the dev server: reload until the server's list agrees.
      await expect
        .poll(async () => {
          await page.reload();
          return items.count();
        }, { timeout: 90_000 })
        .toBe(before - 1);
    });
  });
});

test.describe("the panel", () => {
  test.use({ storageState: storageStatePath("paola") });

  /**
   * Opens the first eligible day of the calendar.
   *
   * @param {Page} page - The page.
   * @returns {Promise<Locator>} The day's button.
   */
  async function openFirstDay(page: Page): Promise<Locator> {
    await page.goto("/");
    const day = page.locator('button[aria-haspopup="dialog"]').first();
    await day.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(450); // the entry animation
    return day;
  }

  test("a phone gets a bottom sheet under the navigation bar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openFirstDay(page);
    const box = (await page.getByRole("dialog").boundingBox())!;
    expect(Math.round(box.y + box.height)).toBe(844);
    expect(Math.round(box.width)).toBe(390);
    expect(box.y).toBeGreaterThanOrEqual(60); // never over the bar
    await expect(page.getByRole("dialog").locator(".dm-wood")).toBeVisible();
  });

  test("desktop gets it centred", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openFirstDay(page);
    const box = (await page.getByRole("dialog").boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - 640)).toBeLessThan(3);
    expect(box.width).toBeLessThanOrEqual(420);
    expect(box.y).toBeGreaterThanOrEqual(60);
    expect(box.y + box.height).toBeLessThan(900);
  });

  test("a short window keeps the panel inside it and scrolls the body", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 520 });
    await openFirstDay(page);
    const box = (await page.getByRole("dialog").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(520);
    const body = page.getByRole("dialog").locator(".overflow-y-auto").first();
    expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  });

  test("Escape and the close button give focus back to the day", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const day = await openFirstDay(page);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(day).toBeFocused();

    await day.click();
    await page.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(day).toBeFocused();
  });

  test("with reduced motion the entry is a plain fade", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.locator('button[aria-haspopup="dialog"]').first().click();
    const name = await page.getByRole("dialog").evaluate((el) => getComputedStyle(el).animationName);
    expect(name).toBe("dm-fade-in");
  });

  for (const colorScheme of ["dark", "light"] as const) {
    test(`${colorScheme}: the open panel passes axe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: 390, height: 844 });
      await openFirstDay(page);
      await expectNoBlockingViolations(page, '[role="dialog"]');
    });
  }
});
