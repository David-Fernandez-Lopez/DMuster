import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-13 · the shared kit: the showcase passes axe in both themes, the controls work from the keyboard, and the screens that
// now use the pieces still do their job.
test.setTimeout(240_000); // pages compile on first visit in the dev server
test.use({ viewport: { width: 390, height: 844 } });

/**
 * Fails on serious or critical axe violations (optionally inside a selector).
 *
 * @param {Page} page - Page to check.
 * @param {string} [include] - Selector to limit the check to.
 * @returns {Promise<void>}
 */
async function expectNoBlockingViolations(page: Page, include?: string): Promise<void> {
  const builder = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("nextjs-portal");
  const results = await (include ? builder.include(include) : builder).analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
}

test.describe("the showcase", () => {
  test.use({ storageState: storageStatePath("paola") });

  for (const colorScheme of ["dark", "light"] as const) {
    test(`${colorScheme}: /dev/kit passes axe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/dev/kit");
      await expect(page.getByRole("heading", { name: "El kit de piezas" })).toBeVisible();
      await expectNoBlockingViolations(page, "main");
    });
  }

  test("a Switch flips with Space and keeps its text", async ({ page }) => {
    await page.goto("/dev/kit");
    const toggle = page.getByRole("switch", { name: "Sin controlar, apagado" });
    await expect(toggle).not.toBeChecked();
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(toggle).toBeChecked();
    await page.keyboard.press("Space");
    await expect(toggle).not.toBeChecked();
  });

  test("the Stepper counts to its ends and says «sin mínimo» at zero", async ({ page }) => {
    await page.goto("/dev/kit");
    const group = page.getByRole("group", { name: "Mínimo de jugadores" });
    const output = group.locator("output");
    await expect(output).toHaveText("4 de 7");
    await group.getByRole("button", { name: /Aumentar/ }).click();
    await expect(output).toHaveText("5 de 7");
    for (let i = 0; i < 5; i += 1) await group.getByRole("button", { name: /Reducir/ }).click();
    await expect(output).toHaveText("Sin mínimo");
    await expect(group.getByRole("button", { name: /Reducir/ })).toBeDisabled();
  });

  test("an InfoTip opens its text and Escape folds it", async ({ page }) => {
    await page.goto("/dev/kit");
    const tip = page.getByRole("button", { name: /Más información: Interruptor/ });
    await tip.click();
    const text = page.getByText("Un interruptor con texto visible");
    await expect(text).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(text).toBeHidden();
  });

  test("a SegmentedControl presses one option at a time", async ({ page }) => {
    await page.goto("/dev/kit");
    const all = page.getByRole("button", { name: "Todas", exact: true });
    await all.click();
    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: /^Pendientes/ })).toHaveAttribute("aria-pressed", "false");
  });
});

test.describe("the screens", () => {
  test.use({ storageState: storageStatePath("paola") });

  test("the statistics tabs are underlined links that keep the period", async ({ page }) => {
    await page.goto("/statistics/group?period=last12");
    const tabs = page.getByRole("navigation", { name: "Secciones de estadísticas" });
    await expect(tabs.getByRole("link", { name: "Grupo" })).toHaveAttribute("aria-current", "page");
    // No scroll arrows where nothing scrolls: the strip may move sideways, never up and down.
    expect(await tabs.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
    await expect(tabs.getByRole("link", { name: "Yo" })).toHaveAttribute("href", /period=last12/);
    await tabs.getByRole("link", { name: "Yo" }).click();
    await expect(page).toHaveURL(/\/statistics\/me\?period=last12/);
    await expect(tabs.getByRole("link", { name: "Yo" })).toHaveAttribute("aria-current", "page");
  });

  test("a period with no games shows the dice, the phrase and the way out", async ({ page }) => {
    await page.goto("/statistics/group?period=2020");
    const card = page.locator("main .border-dashed").first();
    await expect(card).toBeVisible();
    await expect(card.locator("svg[aria-hidden='true']")).toBeVisible();
    await expect(card.getByRole("link")).toBeVisible();
  });

  test("the players page lists each person as a compact row with their character under their name", async ({ page }) => {
    await page.goto("/campaigns");
    await page.getByRole("button", { name: "Más acciones de Academia" }).click();
    await page.getByRole("menuitem", { name: "Jugadores" }).click();
    const rows = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /Acciones sobre/ }) });
    await expect(rows.first()).toBeVisible({ timeout: 90_000 });
    expect(await rows.count()).toBeGreaterThan(3);
    for (const row of await rows.all()) {
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(56);
    }
    await expectNoBlockingViolations(page, "main");
  });

  test("the holidays are one list of rows, each with its trash button", async ({ page }) => {
    await page.goto("/holidays");
    const rows = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Quitar festivo:/ }) });
    await expect(rows.first()).toBeVisible({ timeout: 90_000 });
    expect((await rows.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe("the profile selectors", () => {
  test.use({ storageState: storageStatePath("ana") });

  test("the theme and the language still save and survive a reload", async ({ page }) => {
    await page.goto("/profile");
    const pressed = (group: string, option: string) =>
      page.getByRole("group", { name: group }).getByRole("button", { name: option, exact: true });

    await pressed("Tema", "Pergamino").click();
    await expect(pressed("Tema", "Pergamino")).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(pressed("Tema", "Pergamino")).toHaveAttribute("aria-pressed", "true");
    await pressed("Tema", "Bosque").click();
    await expect(pressed("Tema", "Bosque")).toHaveAttribute("aria-pressed", "true");

    await pressed("Idioma", "English").click();
    await expect(pressed("Language", "English")).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 });
    await pressed("Language", "Español").click();
    await expect(pressed("Idioma", "Español")).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 });
  });
});
