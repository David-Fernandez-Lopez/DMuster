import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";
import { APP_ROUTES } from "./routes";

// RW-07 · every page uses one of the three widths of the design system: forms 640 px,
// lists 800 px, grids / calendar / tables 1100 px (max-w-form, max-w-list, max-w-wide).
test.use({ storageState: storageStatePath("paola"), viewport: { width: 1280, height: 800 } });
test.setTimeout(240_000); // pages compile on first visit in the dev server

const WIDTHS: Record<string, number> = { form: 640, list: 800, wide: 1100 };

/**
 * The `max-width` of the page's `<main>`, in pixels.
 *
 * @param {Page} page - The page, already loaded.
 * @returns {Promise<number>} The cap, or NaN if there is none.
 */
async function mainWidth(page: Page): Promise<number> {
  await expect(page.locator("main")).toBeVisible();
  return page.locator("main").first().evaluate((main) => Number.parseFloat(getComputedStyle(main).maxWidth));
}

const EXPECTED: Record<string, keyof typeof WIDTHS> = {
  "/": "wide",
  "/availability": "list",
  "/sessions": "list",
  "/campaigns": "wide",
  "/rolls": "wide",
  "/statistics/group": "wide",
  "/statistics/me": "wide",
  "/profile": "list",
  "/holidays": "list",
  "/campaigns/new": "form",
};

test.describe("page widths", () => {
  for (const route of [...APP_ROUTES, "/holidays", "/campaigns/new"]) {
    test(`${route} is ${EXPECTED[route]}`, async ({ page }) => {
      await page.goto(route);
      expect(await mainWidth(page)).toBe(WIDTHS[EXPECTED[route]]);
    });
  }

  test("a campaign's own pages: players is a list, edit a form, rolls a grid", async ({ page }) => {
    await page.goto("/campaigns");
    const card = page.getByRole("listitem").filter({ hasText: "Academia" }).first();
    const href = async (name: string) => (await card.getByRole("link", { name }).first().getAttribute("href")) ?? "";
    const [players, edit, rolls] = [await href("Jugadores"), await href("Editar"), await href("Críticos y pifias")];

    await page.goto(players);
    expect(await mainWidth(page)).toBe(WIDTHS.list);
    await page.goto(edit);
    expect(await mainWidth(page)).toBe(WIDTHS.form);
    await page.goto(rolls);
    expect(await mainWidth(page)).toBe(WIDTHS.wide);
  });
});
