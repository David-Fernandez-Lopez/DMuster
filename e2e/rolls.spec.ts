import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { campaignPath } from "./campaigns";
import { storageStatePath } from "./env";

// RW-18 · a campaign's critical and fumble log: «La mesa», the rolls and «Anotar». Academia hides its DM's rolls, has one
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
  await page.goto(`${await campaignPath(page, name)}/rolls`);
  await expect(page.getByRole("heading", { name: "Tiradas" })).toBeVisible({ timeout: 90_000 });
}

const rows = (page: Page) => page.locator("[data-roll-list] > li");
const table = (page: Page) => page.locator("main section[aria-label='La mesa']");
/** How far the page can be scrolled sideways. */
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe("on a phone", () => {
  test.use({ storageState: storageStatePath("paola"), viewport: { width: 390, height: 844 } });

  test("nothing scrolls sideways and each card keeps its two counts side by side", async ({ page }) => {
    await openLog(page, "Academia");
    expect(await overflow(page)).toBe(0);
    for (const width of [360, 390, 800, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const card of await table(page).getByRole("listitem").all()) {
        const [critical, fumble] = await card.getByRole("button").all();
        // Whatever the number inside: try a four-digit one.
        await critical.evaluate((el) => (el.childNodes[1].textContent = "9999"));
        expect((await fumble.boundingBox())!.y).toBe((await critical.boundingBox())!.y);
        expect(await critical.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
      }
    }
  });

  test("a long hand-written text is cut in the list and read in full in the roll's detail", async ({ page }) => {
    const text = "A".repeat(40);
    await openLog(page, "Academia");
    await table(page).getByRole("button", { name: /^Anotar pifia de Lift/ }).click();
    const panel = page.getByRole("dialog");
    await panel.getByRole("combobox", { name: "Habilidad o condición" }).fill("Personalizado");
    await panel.locator('[role="option"]').filter({ hasText: "Personalizado" }).first().click();
    await panel.getByRole("textbox").last().fill(text);
    await panel.getByRole("button", { name: "Anotar pifia de Lift" }).click();
    await expect(panel).toBeHidden({ timeout: 90_000 });

    const row = rows(page).filter({ hasText: text });
    const pill = row.getByRole("button", { name: new RegExp(text) });
    const name = row.getByText("Adri", { exact: true });
    const nameBox = (await name.boundingBox())!;
    expect((await pill.boundingBox())!.x).toBeGreaterThanOrEqual(nameBox.x + nameBox.width);
    expect(await overflow(page)).toBe(0);

    await pill.click();
    await expect(panel.getByRole("heading", { name: "Personalizado", exact: true })).toBeVisible();
    await expect(panel.getByText(text, { exact: true })).toBeVisible();
    expect(await panel.getByText(text, { exact: true }).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(row).toHaveCount(0, { timeout: 30_000 });
  });

  test("the old global address lands on the campaigns", async ({ page }) => {
    await page.goto("/rolls");
    await expect(page).toHaveURL(/\/campaigns$/, { timeout: 90_000 });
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

  test("the filters open in a panel and «Todos» clears them, with no chips", async ({ page }) => {
    await openLog(page, "Academia");
    const all = await rows(page).count();
    await page.getByRole("button", { name: "Filtros", exact: true }).click();
    await page.getByRole("dialog").getByLabel("Tipo").selectOption("FUMBLE");
    await expect(rows(page)).not.toHaveCount(all, { timeout: 60_000 });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Filtros (1)" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Quitar filtro/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Filtros (1)" }).click();
    await page.getByRole("dialog").getByLabel("Tipo").selectOption("");
    await page.keyboard.press("Escape");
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

  test("has the table with its ⋯, no other add button, no card of their own, and the arcs in Ajustes", async ({ page }) => {
    await openLog(page, "Academia");
    await expect(page.getByRole("button", { name: "Anotar", exact: true })).toHaveCount(0);
    await expect(rows(page).first().getByRole("button", { name: /^Acciones de la tirada/ })).toBeVisible();
    await expect(table(page).getByRole("listitem").filter({ hasText: "Paola" })).toHaveCount(0); // showDmRolls off
    await expect(page.getByRole("button", { name: "Gestionar arcos" })).toHaveCount(0);

    await page.goto(page.url().replace(/rolls$/, "settings"));
    const arcs = page.locator("main section").filter({ has: page.getByRole("heading", { name: "Arcos" }) });
    await expect(arcs.getByRole("textbox").first()).toHaveValue("El examen", { timeout: 90_000 });
    await expect(arcs.getByRole("textbox").last()).toHaveAttribute("placeholder", "Arco 2");
    await arcs.getByRole("button", { name: "Eliminar" }).click();
    await expect(page.getByRole("dialog", { name: "¿Eliminar el arco 1?" })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("a campaign that shows the DM's rolls gives them a card", async ({ page }) => {
    await openLog(page, "Verkko");
    await expect(table(page).getByRole("listitem").filter({ hasText: "Sergio" })).toHaveCount(1);
  });
});

test.describe("as a player", () => {
  test.use({ storageState: storageStatePath("ana"), viewport: { width: 1280, height: 900 } });

  test("can log", async ({ page }) => {
    await openLog(page, "Academia");
    await expect(table(page).getByRole("button", { name: /^Anotar crítico de/ }).first()).toBeVisible();
  });
});
