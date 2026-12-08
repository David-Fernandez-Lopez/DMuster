import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-22 · «Mi disponibilidad»: one row per day, grouped by weekend or holiday, answered rows leaving «Pendientes».
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("ana") });

const rows = (page: Page) => page.locator("main li[data-day]");

/** Opens the screen and waits until its tabs answer. */
async function open(page: Page, width = 390): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/availability");
  const pending = page.getByRole("button", { name: /^Pendientes \(\d+\)$/ });
  await expect(pending).toBeVisible({ timeout: 90_000 });
  const all = page.getByRole("button", { name: "Todas", exact: true });
  await expect(async () => {
    await all.click();
    await expect(all).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  await pending.click();
}

test("one short row per day under its weekend, saying only what changes", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(/^Fin de semana · |^Festivo · /);
  await page.getByRole("button", { name: "Todas", exact: true }).click();
  await expect(rows(page).first()).toContainText(/^(Vie|Sáb|Dom|Lun|Mar|Mié|Jue) \d+/);
  await expect(page.getByText("Afecta a")).toHaveCount(0);
  // Ana attends Academia's session on the first weekend day ahead.
  await expect(page.getByText("Ya juegas AC").first()).toBeVisible();
});

test("the tabs and the months select share a line on a phone", async ({ page }) => {
  await open(page);
  const tabs = await page.getByRole("button", { name: /^Pendientes/ }).boundingBox();
  const months = await page.locator("main select").boundingBox();
  expect(Math.abs(tabs!.y - months!.y)).toBeLessThan(6);
});

test("answering in «Pendientes» takes the row away, and Undo brings it back", async ({ page }) => {
  await open(page);
  const before = await rows(page).count();
  const day = (await rows(page).first().getAttribute("data-day"))!;
  const row = page.locator(`main li[data-day="${day}"]`);

  await row.getByRole("button", { name: "Tal vez", exact: true }).click();
  await expect(row).toContainText("Respondido");
  await expect(rows(page)).toHaveCount(before - 1);
  await expect(page.getByRole("button", { name: `Pendientes (${before - 1})` })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: `Quedan ${before - 1}.` })).toBeVisible();

  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(rows(page)).toHaveCount(before, { timeout: 30_000 });
  await expect(row.getByRole("button", { name: "Tal vez", exact: true })).toHaveAttribute("aria-pressed", "false");
});

test("in «Todas» an answered row stays", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Todas", exact: true }).click();
  const last = rows(page).nth(2); // not the bottom ones, which the toast covers
  const count = await rows(page).count();
  const maybe = last.getByRole("button", { name: "Tal vez", exact: true });
  await maybe.click();
  await expect(maybe).toHaveAttribute("aria-pressed", "true");
  await expect(rows(page)).toHaveCount(count);
  await maybe.click(); // leave the day as it was
  await expect(maybe).toHaveAttribute("aria-pressed", "false");
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: the rows fit and pass axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const width of [320, 390, 1280]) {
      await open(page, width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      // The four words keep to one line inside their buttons.
      const clipped = await rows(page)
        .first()
        .locator("button.dm-status")
        .evaluateAll((buttons) => buttons.filter((b) => b.scrollWidth > b.clientWidth + 1).length);
      expect(clipped, `${width}px`).toBe(0);
      await page.screenshot({ path: `artifacts/shots/rw22/availability-${width}-${colorScheme}.png` });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .include("main")
        .analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
  });
}
