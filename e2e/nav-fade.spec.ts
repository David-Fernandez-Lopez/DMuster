import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-35 · the fade under the navigation bar: what scrolls up melts into the ground before it passes the bar, at every width and in
// both themes, and keyboard focus and anchor jumps stop below it.
test.use({ storageState: storageStatePath("paola") });
test.setTimeout(240_000); // pages compile on first visit in the dev server

/**
 * The fade's geometry as CSS sees it, and the bar's real bottom edge.
 *
 * @param {Page} page - A loaded app page.
 * @returns {Promise<{ navBottom: number; fade: number; barBottom: number; layer: boolean }>} Pixels.
 */
async function geometry(page: Page) {
  return page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;";
    document.body.append(probe);
    const px = (name: string) => {
      probe.style.height = `var(${name})`;
      return probe.getBoundingClientRect().height;
    };
    const result = {
      navBottom: px("--nav-bottom"),
      fade: px("--nav-fade"),
      barBottom: document.querySelector("header")!.getBoundingClientRect().bottom,
      layer: Boolean(document.querySelector("[data-nav-fade]")) && style.scrollPaddingTop !== "auto",
    };
    probe.remove();
    return result;
  });
}

for (const colorScheme of ["dark", "light"] as const) {
  for (const width of [390, 768, 1279, 1280, 1440]) {
    test.describe(`${colorScheme} · ${width}px`, () => {
      test.use({ colorScheme, viewport: { width, height: 800 } });

      test("the fade starts at the bar's bottom edge and clears right under it", async ({ page }) => {
        await page.goto("/statistics/group");
        await expect(page.locator("header")).toBeVisible({ timeout: 90_000 });
        const g = await geometry(page);
        expect(g.layer).toBe(true);
        // Opaque at least down to the bar, so nothing shows above or beside it.
        expect(g.navBottom).toBeGreaterThanOrEqual(g.barBottom - 0.5);
        expect(g.navBottom).toBeLessThanOrEqual(g.barBottom + 0.5);
        // The page's own top padding (24 px at least) never sits under the gradient at rest.
        expect(g.fade).toBeLessThanOrEqual(24);
      });
    });
  }
}

test.describe("scrolling", () => {
  test.use({ colorScheme: "light", viewport: { width: 390, height: 800 } });

  test("keyboard focus and the profile index stop below the fade", async ({ page }) => {
    await page.goto("/profile");
    await expect(page.locator("header")).toBeVisible({ timeout: 90_000 });
    const g = await geometry(page);
    const clear = g.navBottom + g.fade;

    // Tab down the page: whatever has focus is never left under the fade.
    for (let i = 0; i < 60; i += 1) {
      await page.keyboard.press("Tab");
      const { top, what } = await page.evaluate(() => ({
        top: document.activeElement?.getBoundingClientRect().top ?? 9999,
        what: `${document.activeElement?.tagName} ${(document.activeElement as HTMLElement)?.innerText?.slice(0, 30) ?? ""} ${document.activeElement?.getAttribute("aria-label") ?? ""}`,
      }));
      if (what.startsWith("NEXTJS-PORTAL")) break; // the dev overlay, not app UI
      const skip = await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest("header")));
      if (!skip) expect(top).toBeGreaterThanOrEqual(clear - 1);
    }

    // An anchor jump lands the card's heading below it.
    await page.evaluate(() => window.scrollTo(0, 0));
    const link = page.locator('main a[href^="#"]').last();
    const id = (await link.getAttribute("href"))!.slice(1);
    await link.click();
    await expect.poll(async () => page.evaluate((target) => document.getElementById(target)!.getBoundingClientRect().top, id)).toBeGreaterThanOrEqual(clear - 1);
  });

  test("a page scrolled by a screen leaves no content visible above the bar's edge", async ({ page }) => {
    await page.goto("/statistics/group");
    await expect(page.locator("header")).toBeVisible({ timeout: 90_000 });
    // The fade lets clicks through; for the probe it must answer like any other layer.
    await page.addStyleTag({ content: "[data-nav-fade]{pointer-events:auto !important}" });
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(300);
    // The topmost element at several points inside the band is the fade or the bar, never page content.
    const covered = await page.evaluate(() => {
      const header = document.querySelector("header")!;
      const bottom = header.getBoundingClientRect().bottom;
      const offenders: string[] = [];
      for (let y = 2; y < bottom; y += 8) {
        for (const x of [4, 120, 380]) {
          const el = document.elementFromPoint(x, y);
          if (el && el !== header.parentElement && !el.closest("header") && !el.hasAttribute("data-nav-fade") && !el.closest("[data-nav-fade]")) {
            offenders.push(`${x},${y} ${el.tagName}`);
          }
        }
      }
      return offenders;
    });
    expect(covered).toEqual([]);
  });
});
