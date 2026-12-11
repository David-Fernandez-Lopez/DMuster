import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { type E2eUser, storageStatePath } from "./env";
import { campaignPath } from "./campaigns";
import { APP_ROUTES, CAMPAIGN_TABS, EXTRA_APP_ROUTES, PUBLIC_ROUTES } from "./routes";

/**
 * Violations that exist today, recorded when the suite was added (RW-02) so the
 * smoke test can fail on anything NEW. Each one names the rule and the route;
 * remove it as soon as the ticket that fixes it lands (RW-20 for the calendar, RW-10/13 for
 * the pills, RW-35 for the final pass). RW-06 retired the Pergamino `ink-muted` ones. Never add an entry to make a new regression pass.
 */
const KNOWN_VIOLATIONS: { scheme: Scheme; route: string; rule: string; fixedBy: string }[] = [
];

type Scheme = "dark" | "light";

/** Impacts that fail the test. */
const BLOCKING = new Set(["serious", "critical"]);

/**
 * Runs axe on the current page (WCAG 2.x A/AA) and returns the blocking
 * violations that are not on the known list for that route.
 *
 * @param {Page} page - Loaded page.
 * @param {string} route - Route used to match the known list.
 * @param {Scheme} scheme - Colour scheme the page was loaded in.
 * @returns {Promise<string[]>} One readable line per new violation.
 */
async function newBlockingViolations(page: Page, route: string, scheme: Scheme): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // Next.js dev overlay, not app UI.
    .exclude("nextjs-portal")
    .analyze();

  return results.violations
    .filter((v) => BLOCKING.has(v.impact ?? ""))
    .filter((v) => !KNOWN_VIOLATIONS.some((k) => k.scheme === scheme && k.route === route && k.rule === v.id))
    .map((v) => `${v.impact} ${v.id} (${v.nodes.length}×): ${v.help} — ${v.nodes[0]?.target.join(" ")}`);
}

// Bosque (dark, the main theme) and Pergamino (light), through the OS
// preference the app follows when no theme cookie is set.
for (const colorScheme of ["dark", "light"] as const) {
  for (const user of ["paola", "ana"] as E2eUser[]) {
    test.describe(`axe as ${user} (${colorScheme})`, () => {
      test.use({ storageState: storageStatePath(user), colorScheme });

      for (const route of APP_ROUTES) {
        test(`${route} has no serious or critical violations`, async ({ page }) => {
          await page.goto(route);
          await page.waitForLoadState("networkidle");
          expect(await newBlockingViolations(page, route, colorScheme)).toEqual([]);
        });
      }

      // RW-35 · the screens outside the main navigation: holidays, new campaign, one campaign's sheet and tabs, and its statistics.
      test("the other screens have no serious or critical violations", async ({ page }) => {
        test.setTimeout(300_000);
        const base = await campaignPath(page, "Academia");
        const id = base.split("/").pop();
        const routes = [
          ...EXTRA_APP_ROUTES,
          ...CAMPAIGN_TABS.map((tab) => `${base}${tab}`),
          `/statistics/campaigns/${id}`,
        ];
        const found: string[] = [];
        for (const route of routes) {
          const response = await page.goto(route);
          // A screen that is not for this person (settings for a player) answers 404: nothing to check there.
          if (response && response.status() === 404) continue;
          await page.waitForLoadState("networkidle");
          for (const line of await newBlockingViolations(page, route, colorScheme)) found.push(`${route}: ${line}`);
        }
        expect(found).toEqual([]);
      });
    });
  }
}

test.describe("axe signed out", () => {
  test.use({ colorScheme: "dark" });
  for (const route of PUBLIC_ROUTES) {
    test(`${route} has no serious or critical violations`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      expect(await newBlockingViolations(page, route, "dark")).toEqual([]);
    });
  }
});
