import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { type E2eUser, storageStatePath } from "./env";
import { APP_ROUTES, PUBLIC_ROUTES } from "./routes";

/**
 * Violations that exist today, recorded when the suite was added (RW-02) so the
 * smoke test can fail on anything NEW. Each one names the rule and the route;
 * remove it as soon as the ticket that fixes it lands (RW-06/07 for colour and
 * type, RW-35 for the final pass). Never add an entry to make a new regression pass.
 */
const KNOWN_VIOLATIONS: { scheme: Scheme; route: string; rule: string; fixedBy: string }[] = [
  // Calendar: dimmed day numbers and other campaigns' muted chips (text-[10px]), 1.5–4.4:1.
  { scheme: "dark", route: "/", rule: "color-contrast", fixedBy: "RW-07, RW-20" },
  { scheme: "light", route: "/", rule: "color-contrast", fixedBy: "RW-07, RW-20" },
  // Pergamino: ink-muted on the card background is 4.38:1, just under 4.5.
  { scheme: "light", route: "/availability", rule: "color-contrast", fixedBy: "RW-06" },
  { scheme: "light", route: "/campaigns", rule: "color-contrast", fixedBy: "RW-06" },
  { scheme: "light", route: "/rolls", rule: "color-contrast", fixedBy: "RW-06" },
  { scheme: "light", route: "/statistics/me", rule: "color-contrast", fixedBy: "RW-06" },
  { scheme: "light", route: "/profile", rule: "color-contrast", fixedBy: "RW-06" },
  // Pergamino: the S pill (green text on soft green) is 2.69:1; on-status/<state>-fill replace it.
  { scheme: "light", route: "/sessions", rule: "color-contrast", fixedBy: "RW-06" },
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
