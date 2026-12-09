import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-28 · Statistics aligned with the rest: wooden header, and tags inside the monthly bars.
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("paola") });

async function open(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/statistics/group?period=all");
  await expect(page.getByRole("heading", { level: 1, name: "Estadísticas" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("combobox", { name: "Periodo" })).toBeVisible();
}

test("a bar's segment names its campaign, and pressing it highlights", async ({ page }) => {
  await open(page, 1280);
  const tag = page.locator("[data-segment-tag]").first();
  await expect(tag).toBeVisible();
  await expect(tag).toHaveText(/^[A-Z0-9]{2}$/);
  const segment = page.locator("button[aria-pressed]").filter({ has: page.locator("[data-segment-tag]") }).first();
  await expect(async () => {
    await segment.click();
    await expect(page.getByText(/^Destacando .+: \d+ partidas?$/)).toBeVisible({ timeout: 1000 });
  }).toPass();
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: fits every width and passes axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const width of [320, 390, 1280]) {
      await open(page, width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      // A tag is never wider than its segment.
      const spills = await page.locator("[data-segment-tag]:visible").evaluateAll(
        (tags) => tags.filter((tag) => tag.getBoundingClientRect().width > tag.parentElement!.getBoundingClientRect().width).length,
      );
      expect(spills).toBe(0);
      await page.screenshot({ path: `artifacts/shots/rw28/group-${width}-${colorScheme}.png`, fullPage: true });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include("main").analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
  });
}
