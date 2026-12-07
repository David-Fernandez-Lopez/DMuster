import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-18 · the critical and fumble log: «La mesa», the rolls, «Anotar» and the arcs. Academia hides its DM's rolls, has one
// arc and a fallen character (David's Kaladin).
test.setTimeout(240_000); // pages compile on first visit in the dev server

/**
 * Opens a campaign's log.
 *
 * @param {Page} page - Signed-in page.
 * @param {string} name - The campaign's name.
 * @returns {Promise<void>}
 */
async function openLog(page: Page, name: string): Promise<void> {
  await page.goto("/campaigns");
  // The groups only fold on a phone (on desktop their heading is not clickable).
  const section = page.getByRole("button", { name: /Como jugador/ });
  if (page.viewportSize()!.width < 768 && (await section.getAttribute("aria-expanded")) === "false") await section.click();
  const href = await page.locator("main").getByRole("link", { name, exact: true }).first().getAttribute("href");
  await page.goto(`${href}/rolls`);
  await expect(page.getByRole("heading", { name: "Tiradas" })).toBeVisible({ timeout: 90_000 });
}

const rows = (page: Page) => page.locator("[data-roll-list] > li");
const table = (page: Page) => page.locator("main section[aria-label='Academia']");
/** How far the page can be scrolled sideways. */
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe("on a phone", () => {
  test.use({ storageState: storageStatePath("paola"), viewport: { width: 390, height: 844 } });

  test("neither page scrolls sideways", async ({ page }) => {
    await openLog(page, "Academia");
    expect(await overflow(page)).toBe(0);
    await page.goto("/rolls");
    await expect(page.getByRole("heading", { name: "Tiradas" })).toBeVisible({ timeout: 90_000 });
    expect(await overflow(page)).toBe(0);
  });

  test("«+» opens the form with who and what chosen, suggests their most used skill and can be undone", async ({ page }) => {
    await openLog(page, "Academia");
    await table(page).getByRole("button", { name: /^Anotar crítico de Lift/ }).click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByRole("radio", { name: /Lift/ })).toBeChecked();
    await expect(panel.getByRole("radio", { name: "Crítico" })).toBeChecked();
    await panel.getByRole("combobox", { name: "Habilidad o condición" }).click();
    await expect(panel.locator('[role="option"]').first()).toContainText("la más usada de Lift");
    await panel.locator('[role="option"]').first().click();
    const before = await rows(page).count();
    await panel.getByRole("button", { name: "Anotar crítico de Lift" }).click();
    await expect(panel).toBeHidden({ timeout: 90_000 });
    await expect(rows(page)).toHaveCount(before + 1);
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(rows(page)).toHaveCount(before, { timeout: 30_000 });
  });

  test("the filters open in a panel and leave a chip that removes them", async ({ page }) => {
    await openLog(page, "Academia");
    const all = await rows(page).count();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await page.getByRole("dialog").getByLabel("Tipo").selectOption("FUMBLE");
    await expect(rows(page)).not.toHaveCount(all, { timeout: 60_000 });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Filtros (1)" })).toBeVisible();
    await page.getByRole("button", { name: "Quitar filtro: Pifia" }).click();
    await expect(rows(page)).toHaveCount(all, { timeout: 60_000 });
  });

  test("a fallen character keeps its rolls, apart from the cards", async ({ page }) => {
    await openLog(page, "Academia");
    await expect(table(page)).toContainText("Kaladin (David, caído) dejó");
    await table(page).locator("p").filter({ hasText: "Kaladin" }).getByRole("link", { name: "Ver" }).click();
    await expect(page.getByRole("button", { name: "Quitar filtro: Kaladin" })).toBeVisible({ timeout: 60_000 });
    await expect(rows(page).filter({ hasText: "Kaladin" })).toHaveCount(await rows(page).count());
  });

  for (const colorScheme of ["dark", "light"] as const) {
    test(`${colorScheme}: the log passes axe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await openLog(page, "Academia");
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .exclude("nextjs-portal")
          .include("main")
          .analyze();
        const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
      }
    });
  }
});

test.describe("as the DM on desktop", () => {
  test.use({ storageState: storageStatePath("paola"), viewport: { width: 1280, height: 900 } });

  test("has the table with its ⋯, one main action, the arcs panel and no card of their own", async ({ page }) => {
    await openLog(page, "Academia");
    await expect(page.locator("main .dm-btn-primary")).toHaveCount(1);
    await expect(rows(page).first().getByRole("button", { name: /^Acciones de la tirada/ })).toBeVisible();
    await expect(table(page).getByRole("listitem").filter({ hasText: "Paola" })).toHaveCount(0); // showDmRolls off

    await page.getByRole("button", { name: "Gestionar arcos" }).click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByRole("textbox").first()).toHaveValue("El examen");
    await expect(panel.getByRole("textbox").last()).toHaveAttribute("placeholder", "Arco 2");
    await panel.getByRole("button", { name: "Eliminar" }).click();
    await expect(page.getByRole("dialog", { name: "¿Eliminar el arco 1?" })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("a campaign that shows the DM's rolls gives them a card", async ({ page }) => {
    await openLog(page, "Verkko");
    await expect(page.locator("main section[aria-label='Verkko'] li").filter({ hasText: "Sergio" })).toHaveCount(1);
  });
});

test.describe("as a player", () => {
  test.use({ storageState: storageStatePath("ana"), viewport: { width: 1280, height: 900 } });

  test("logs but does not manage arcs", async ({ page }) => {
    await openLog(page, "Academia");
    await expect(page.getByRole("button", { name: "Anotar", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Gestionar arcos" })).toHaveCount(0);
  });
});
