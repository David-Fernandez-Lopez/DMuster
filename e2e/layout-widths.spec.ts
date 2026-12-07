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

  test("a campaign's own pages are wide, and their tab content fills them in two columns", async ({ page }) => {
    await page.goto("/campaigns");
    const card = page.getByRole("listitem").filter({ hasText: "Academia" }).first();
    const href = async (name: string) => (await card.getByRole("link", { name }).first().getAttribute("href")) ?? "";
    const [players, settings, rolls] = [await href("Jugadores"), await href("Ajustes"), await href("Críticos y pifias")];
    // How many columns the content's blocks stand in: the number of distinct left edges.
    const columns = (selector: string) =>
      page
        .locator(selector)
        .evaluateAll((nodes) => new Set(nodes.map((node) => Math.round(node.getBoundingClientRect().left))).size);

    await page.goto(players);
    expect(await mainWidth(page)).toBe(WIDTHS.wide);
    expect(await columns("[data-tab-content] ul > li")).toBe(2);
    // Every person's card is the same height, the DM's included, and each one closes its bottom edge.
    const cards = await page.locator("[data-tab-content] ul > li").evaluateAll((nodes) =>
      nodes.map((node) => ({
        height: Math.round(node.getBoundingClientRect().height),
        bottom: getComputedStyle(node).borderBottomWidth,
        dm: node.hasAttribute("data-highlight"),
        edge: getComputedStyle(node).borderTopWidth,
      })),
    );
    expect(new Set(cards.map((card) => card.height)).size).toBe(1);
    expect(cards.filter((card) => card.bottom === "0px")).toEqual([]);
    expect(cards.filter((card) => card.dm).map((card) => card.edge)).toEqual(["2px"]);
    await page.goto(settings);
    expect(await columns("[data-tab-content] > *")).toBe(2);
    await page.goto(rolls);
    expect(await mainWidth(page)).toBe(WIDTHS.wide);
  });
});
