import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-14 · the wooden navigation bar: from 1280 px the main links in a row, the ☰ at every width (with its counter below 1280),
// the counter equal to the Pendientes list, and the runes that turn.
test.setTimeout(240_000); // pages compile on first visit in the dev server

/**
 * Fails on serious or critical axe violations inside the bar (and the menu, when open).
 *
 * @param {Page} page - Page to check.
 * @returns {Promise<void>}
 */
async function expectBarAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .include("header")
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
}

/**
 * The number the bar shows on «Mi disponibilidad» (read from the words for screen readers).
 *
 * @param {Page} page - The page.
 * @returns {Promise<number>} The counter, 0 when it is not drawn.
 */
async function barCount(page: Page): Promise<number> {
  const link = page.locator("header").getByRole("link", { name: /Mi disponibilidad/ });
  const words = (await link.locator(".sr-only").textContent().catch(() => null)) ?? "";
  return Number(/(\d+) días? por responder/.exec(words)?.[1] ?? 0);
}

test.describe("desktop", () => {
  for (const width of [1280, 1440]) {
    test.describe(`${width} px`, () => {
      test.use({ viewport: { width, height: 800 }, storageState: storageStatePath("paola") });

      test("five links on one line each and the ☰ at the right end", async ({ page }) => {
        await page.goto("/");
        const bar = page.locator("header.dm-wood");
        await expect(bar).toBeVisible();
        const links = page.getByRole("navigation", { name: "Navegación principal" }).getByRole("link");
        await expect(links).toHaveCount(5);
        for (const link of await links.all()) {
          expect((await link.boundingBox())!.height).toBeLessThanOrEqual(48); // one line, 44 px
        }
        // No counter on the button here (it is on the link), so its name is just «Abrir menú».
        await expect(bar.getByRole("button", { name: "Abrir menú", exact: true })).toBeVisible();
      });

      test("the ☰ holds Estadísticas, Festivos, Perfil and logout, and not the links already in the bar", async ({ page }) => {
        await page.goto("/");
        const button = page.getByRole("button", { name: "Abrir menú", exact: true });
        await button.click();
        const panel = page.locator("header .dm-wood").first();
        await expect(panel).toBeVisible();
        await expect(panel.getByRole("link")).toHaveText(["Estadísticas", "Gestionar festivos", "Perfil"]);
        const logout = panel.getByRole("button", { name: "Cerrar sesión" });
        await expect(logout).toBeVisible();
        await expect(logout).toHaveClass(/dm-wood-danger/);
        // Every separator is black: none picks up a state colour.
        const lines = await panel.evaluate((el) =>
          [...el.querySelectorAll("*")]
            .map((node) => getComputedStyle(node))
            .flatMap((style) => [
              [style.borderTopWidth, style.borderTopColor],
              [style.borderBottomWidth, style.borderBottomColor],
            ])
            .filter(([width]) => width !== "0px")
            .map(([, color]) => color),
        );
        expect(lines.length).toBeGreaterThanOrEqual(3);
        for (const color of lines) expect(color).toMatch(/^(rgba?\(0, 0, 0|oklab\(0 0 0|color\(srgb 0 0 0)/);
        await expectBarAccessible(page); // the red and the separators, on the open panel
        await page.keyboard.press("Escape");
        await expect(panel).toBeHidden();
        await expect(page.getByRole("button", { name: "Abrir menú", exact: true })).toBeFocused();
      });
    });
  }

  test.describe("a player", () => {
    test.use({ viewport: { width: 1280, height: 800 }, storageState: storageStatePath("ana") });

    test("sees no «Gestionar festivos»", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Abrir menú", exact: true }).click();
      await expect(page.locator("header .dm-wood").first().getByRole("link")).toHaveText(["Estadísticas", "Perfil"]);
    });
  });

  test.describe("axe", () => {
    test.use({ viewport: { width: 1280, height: 800 }, storageState: storageStatePath("paola") });

    for (const colorScheme of ["dark", "light"] as const) {
      test(`${colorScheme}: the bar passes axe`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto("/campaigns");
        await expectBarAccessible(page);
      });
    }
  });
});

test.describe("the counter", () => {
  test.use({ viewport: { width: 1280, height: 900 }, storageState: storageStatePath("ana") });

  test("equals the Pendientes list and falls by one when a day is answered", async ({ page }) => {
    await page.goto("/availability");
    const cards = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Tal vez", exact: true }) });
    await expect(cards.first()).toBeVisible();
    const pending = await cards.count();
    expect(pending).toBeGreaterThan(0);
    expect(await barCount(page)).toBe(pending);

    await cards.first().getByRole("button", { name: "Tal vez", exact: true }).click();
    await expect.poll(() => barCount(page), { timeout: 30_000 }).toBe(pending - 1);
    await expect(cards).toHaveCount(pending - 1);

    // Put it back so the rest of the run sees the seed.
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect.poll(() => barCount(page), { timeout: 30_000 }).toBe(pending);
  });
});

test.describe("below 1280 px", () => {
  test.use({ storageState: storageStatePath("ana") });

  test("at 1100 px the inline links are gone and the ☰ holds them", async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: /Abrir menú/ })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeHidden();
  });

  test("on a phone the ☰ carries the count, opens a wooden panel and gives focus back", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const button = page.getByRole("button", { name: /Abrir menú, \d+ días? por responder/ });
    await expect(button).toBeVisible();
    await button.click();

    const panel = page.locator("header .dm-wood").first(); // the bar itself is `header.dm-wood`; the panel is wood inside it
    await expect(panel).toBeVisible();
    const links = panel.getByRole("link");
    await expect(links.filter({ hasText: "Mi disponibilidad" })).toBeVisible();
    await expect(links.filter({ hasText: "Perfil" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();
    await expectBarAccessible(page);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page.getByRole("button", { name: /Abrir menú/ })).toBeFocused();
  });

  for (const colorScheme of ["dark", "light"] as const) {
    test(`${colorScheme}: the phone bar passes axe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/campaigns");
      await expectBarAccessible(page);
    });
  }
});

test.describe("the runes that turn", () => {
  test.use({ viewport: { width: 1280, height: 800 }, storageState: storageStatePath("paola") });

  test("the desktop logo makes a lap about 4 s after loading, stops on dagaz and waits", async ({ page }) => {
    await page.goto("/");
    const mark = page.locator("header svg[data-spinning]");
    await expect(mark).toHaveAttribute("data-spinning", "false");
    await expect(mark).toHaveAttribute("data-spinning", "true", { timeout: 12_000 });
    const name = await mark.locator("path").first().evaluate((el) => getComputedStyle(el).animationName);
    expect(name).toBe("spin-hex");
    // A lap lasts 6 s; afterwards it rests on dagaz (the first rune lit, the others dark).
    await expect(mark).toHaveAttribute("data-spinning", "false", { timeout: 15_000 });
    const opacities = await mark.locator(".rune-step").evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).opacity));
    expect(opacities).toEqual(["1", "0", "0", "0", "0", "0"]);
  });

  test("with reduced motion it never turns and dagaz stays", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const mark = page.locator("header svg[data-spinning]");
    await page.waitForTimeout(6_500);
    await expect(mark).toHaveAttribute("data-spinning", "false");
    const opacities = await mark.locator(".rune-step").evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).opacity));
    expect(opacities).toEqual(["1", "0", "0", "0", "0", "0"]);
  });

  test("the ☰ shows dagaz first and, with reduced motion, keeps it", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: /Abrir menú/ }).click();
    await page.waitForTimeout(1_500);
    const opacities = await page
      .getByRole("button", { name: /Cerrar menú/ })
      .locator(".rune-step")
      .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).opacity));
    expect(opacities).toEqual(["1", "0", "0", "0", "0", "0"]);
  });
});
