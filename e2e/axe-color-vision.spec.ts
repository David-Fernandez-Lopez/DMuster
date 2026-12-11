import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

import { campaignPath } from "./campaigns";
import { storageStatePath } from "./env";
import { APP_ROUTES, CAMPAIGN_TABS, EXTRA_APP_ROUTES } from "./routes";

// RW-35 · each colour-blind mode swaps the state, campaign and ink tokens, so contrast has to hold in all of them, not only in the
// default palette. Every screen is loaded once per theme and re-checked with `data-color-vision` set to each mode (the stylesheet
// reacts at once); only colour contrast is asked, which is all a mode can change.
const MODES = ["protan", "deutan", "tritan", "all"] as const;

for (const colorScheme of ["dark", "light"] as const) {
  test.describe(`contrast in every colour-blind mode (${colorScheme})`, () => {
    test.use({ storageState: storageStatePath("paola"), colorScheme });
    test.setTimeout(600_000); // pages compile on first visit in the dev server

    test("every screen keeps its contrast in protan, deutan, tritan and all", async ({ page }) => {
      const base = await campaignPath(page, "Academia");
      const routes = [
        ...APP_ROUTES,
        ...EXTRA_APP_ROUTES,
        ...CAMPAIGN_TABS.map((tab) => `${base}${tab}`),
        `/statistics/campaigns/${base.split("/").pop()}`,
      ];
      const found: string[] = [];
      for (const route of routes) {
        await page.goto(route);
        await page.waitForLoadState("networkidle");
        for (const mode of MODES) {
          await page.evaluate((value) => document.documentElement.setAttribute("data-color-vision", value), mode);
          const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).exclude("nextjs-portal").analyze();
          for (const v of results.violations) {
            found.push(`${route} [${mode}] ${v.impact}: ${v.nodes.length}× ${v.nodes[0]?.target.join(" ")}`);
          }
        }
      }
      expect(found).toEqual([]);
    });
  });
}
