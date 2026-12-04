import { test, expect, type Locator } from "@playwright/test";

import { contrastRatio } from "../src/lib/colorScience";
import { storageStatePath } from "./env";

// RW-10 · the buttons: the answer buttons of "Mi disponibilidad" (state fill with dark text, never white,
// aria-pressed, 44 px, the word under the icon on a phone) and every button of the main screens at 44 px.
test.setTimeout(240_000); // pages compile on first visit in the dev server

/**
 * A computed CSS colour (`rgb()`, `rgba()` or `color(srgb …)`) as `#rrggbb`.
 *
 * @param {string} css - The computed value.
 * @returns {string} The hex colour.
 */
function hex(css: string): string {
  const srgb = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(css);
  const channels = srgb ? [srgb[1], srgb[2], srgb[3]].map((v) => Math.round(Number(v) * 255)) : (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  return `#${channels.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * The text and background colours a button shows, as hex.
 *
 * @param {Locator} button - The button.
 * @returns {Promise<{ text: string; fill: string }>} Its colours.
 */
async function colours(button: Locator): Promise<{ text: string; fill: string }> {
  const [text, fill] = await button.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
  return { text: hex(text), fill: hex(fill) };
}

test.describe("the answer buttons", () => {
  test.use({ storageState: storageStatePath("ana") });

  for (const colorScheme of ["dark", "light"] as const) {
    for (const width of [360, 1280]) {
      test(`${colorScheme}, ${width} px: fill with dark text, pressed, 44 px, the word beside or under the icon by room`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.goto("/availability");
        // "Todas": an answered day stays in the list ("Pendientes" would drop its card as soon as it is answered).
        await page.getByRole("button", { name: "Todas", exact: true }).click();

        const card = page.getByRole("listitem").first();
        const buttons = ["Sí", "Sí (Online)", "Tal vez", "No"].map((name) => card.getByRole("button", { name, exact: true }));
        // Start clean: an earlier run may have left this day answered.
        for (const button of buttons) {
          if ((await button.getAttribute("aria-pressed")) === "true") await button.click();
        }
        for (const button of buttons) {
          await expect(button).toBeVisible();
          expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
          await expect(button).toHaveAttribute("aria-pressed", "false");
        }
        // The word goes under the icon when its container is narrower than 24 rem (a phone, or one of the
        // three cards of a desktop row) and beside it when there is room (the day modal, a wide card).
        const [direction, room] = await buttons[1].evaluate((el) => [
          getComputedStyle(el).flexDirection,
          el.parentElement!.getBoundingClientRect().width,
        ]);
        expect(direction).toBe(room >= 384 ? "row" : "column");

        for (const button of buttons) {
          await button.click();
          await expect(button).toHaveAttribute("aria-pressed", "true");
          await page.mouse.move(0, 0);
          await page.waitForTimeout(250);
          const { text, fill } = await colours(button);
          expect(text, "pressed text is never white").not.toBe("#ffffff");
          expect(contrastRatio(text, fill)).toBeGreaterThanOrEqual(4.5);
          // Pressing the chosen one again clears the answer.
          await button.click();
          await expect(button).toHaveAttribute("aria-pressed", "false");
        }
      });
    }
  }
});

test.describe("every button is at least 44 px", () => {
  test.use({ storageState: storageStatePath("paola"), viewport: { width: 390, height: 844 } });

  for (const route of ["/", "/campaigns", "/profile", "/sessions", "/availability"]) {
    test(`${route}`, async ({ page }) => {
      await page.goto(route);
      await page.locator(".dm-btn:visible").first().waitFor();
      const heights = await page.locator(".dm-btn:visible").evaluateAll((nodes) =>
        nodes.map((n) => ({ text: (n.textContent ?? "").trim().slice(0, 30), height: n.getBoundingClientRect().height })),
      );
      expect(heights.length).toBeGreaterThan(0);
      expect(heights.filter((h) => h.height < 43.5)).toEqual([]);
    });
  }
});
