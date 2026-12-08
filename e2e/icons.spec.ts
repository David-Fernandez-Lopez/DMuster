import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-08 · icons are never the only name of a control: every button and link has an accessible
// name and every named icon an alternative. Axe, restricted to those rules, on the screens that
// carry icon-only controls (month arrows, close buttons, chip removers, add / remove attendee).
test.use({ storageState: storageStatePath("paola") });
test.setTimeout(240_000); // pages compile on first visit in the dev server

const RULES = ["button-name", "link-name", "svg-img-alt", "role-img-alt", "aria-hidden-focus"];

/**
 * Fails when axe finds a control without a name, or a named image without a description.
 *
 * @param {Page} page - The page, with whatever modal is under test open.
 * @param {string} [include] - Selector to limit the check to.
 * @returns {Promise<void>}
 */
async function expectNamed(page: Page, include?: string): Promise<void> {
  const builder = new AxeBuilder({ page }).withRules(RULES).exclude("nextjs-portal");
  const results = await (include ? builder.include(include) : builder).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
}

for (const colorScheme of ["dark", "light"] as const) {
  test.describe(`icon-only controls (${colorScheme})`, () => {
    test.use({ colorScheme });

    test("the calendar: month arrows, the filters panel and the day's dialog", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("link", { name: "Mes anterior" })).toBeVisible();
      await expectNamed(page);

      await page.getByRole("button", { name: "Filtros" }).first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNamed(page, '[role="dialog"]');
      await page.getByRole("dialog").getByRole("button", { name: "Cerrar" }).click();
      await expect(page.getByRole("dialog")).toBeHidden();

      await page.locator('button[aria-haspopup="dialog"]').first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNamed(page, '[role="dialog"]');
    });

    test("a form page and a campaign's players page (back link, add player)", async ({ page }) => {
      await page.goto("/campaigns/new");
      await expect(page.getByRole("link", { name: "Mis campañas" })).toBeVisible();
      await expectNamed(page);

      await page.goto("/campaigns");
      const card = page.getByRole("listitem").filter({ hasText: "Academia" }).first();
      await page.goto((await card.getByRole("link", { name: "Jugadores" }).first().getAttribute("href")) ?? "/campaigns");
      await expectNamed(page);
    });
  });
}
