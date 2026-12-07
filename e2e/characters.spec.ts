import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-04: the whole character flow on a phone (390 px), as the player herself,
// then what the DM sees. Runs against the seed: Ana plays Academia with two
// earlier rolls and no character; Paola is its DM.
test.use({ viewport: { width: 390, height: 844 } });

/**
 * Fails on serious or critical axe violations in what is on screen now (the
 * smoke axe test runs before any character exists, so it never sees these).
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

/**
 * Opens Academia from the list and returns its «Tu personaje» card on the summary tab (RW-16).
 *
 * @param {Page} page - Signed-in page.
 * @returns {Promise<import("@playwright/test").Locator>} The card.
 */
async function academiaCard(page: Page) {
  await page.goto("/campaigns");
  const section = page.getByRole("button", { name: /Como jugador/ });
  if ((await section.getAttribute("aria-expanded")) === "false") await section.click();
  await page.locator("main").getByRole("link", { name: "Academia", exact: true }).first().click();
  const card = page.getByRole("region", { name: "Tu personaje" });
  await expect(card).toBeVisible({ timeout: 90_000 });
  return card;
}

test.describe.serial("characters", () => {
  test.describe("as Ana (player)", () => {
    test.use({ storageState: storageStatePath("ana") });

    test("creates her character and gives it her earlier rolls", async ({ page }) => {
      const card = await academiaCard(page);
      await expect(card.getByText("Sin personaje todavía")).toBeVisible();

      await card.getByRole("button", { name: "Añadir personaje" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Nombre").fill("Shallan");
      await dialog.getByLabel(/Concepto/).fill("Tejedora de luz");
      // She has played Shallan for years: the origin is not "today".
      await dialog.getByLabel("Mes").selectOption({ label: "marzo" });
      await dialog.getByLabel("Año").fill("2019");
      const assign = dialog.getByRole("checkbox", { name: "Asignar a Shallan tus 2 tiradas anteriores" });
      await expect(assign).toBeChecked();
      await expect(dialog.getByText("1 crítico")).toBeVisible();
      await expect(dialog.getByText("1 pifia")).toBeVisible();
      await expectNoBlockingViolations(page, '[role="dialog"]');
      await dialog.getByRole("button", { name: "Guardar personaje" }).click();

      // The first save compiles the characters route in the dev server.
      await expect(dialog).toBeHidden({ timeout: 90_000 });
      await expect(card.getByText("Shallan", { exact: true })).toBeVisible();
      await expect(card.getByText(/Tejedora de luz · en la mesa desde marzo de 2019/)).toBeVisible();
    });

    test("edits the month she has been at the table since, and refuses a future one", async ({ page }) => {
      const card = await academiaCard(page);
      await card.getByRole("button", { name: /^Acciones de/ }).click();
      await card.getByRole("menuitem", { name: "Editar personaje" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByLabel("Mes")).toHaveValue("3");
      await expect(dialog.getByLabel("Año")).toHaveValue("2019");

      await dialog.getByLabel("Año").fill(String(new Date().getFullYear() + 1));
      await dialog.getByRole("button", { name: "Guardar" }).click();
      await expect(dialog.getByText("El personaje no puede haber empezado en el futuro.")).toBeVisible();

      await dialog.getByLabel("Mes").selectOption({ label: "enero" });
      await dialog.getByLabel("Año").fill("2018");
      await expectNoBlockingViolations(page, '[role="dialog"]');
      await dialog.getByRole("button", { name: "Guardar" }).click();
      await expect(dialog).toBeHidden();
      await expect(card.getByText(/en la mesa desde enero de 2018/)).toBeVisible();
    });

    test("the log shows the character first and the player underneath", async ({ page }) => {
      await academiaCard(page);
      await page
        .getByRole("navigation", { name: "Secciones de la campaña" })
        .getByRole("link", { name: "Críticos y pifias" })
        .click();
      await page.getByRole("link", { name: "Lista" }).click();

      const anaRows = page.getByRole("listitem").filter({ hasText: "Ana" });
      await expect(anaRows.first().getByText("Shallan", { exact: true })).toBeVisible();
      // David's rolls belong to his fallen Kaladin, not to his current Teft.
      await expect(page.getByRole("listitem").filter({ hasText: "David" }).first().getByText("Kaladin")).toBeVisible();
    });

    test("changes character: Shallan falls, Velo takes over, the history stays", async ({ page }) => {
      const card = await academiaCard(page);
      await card.getByRole("button", { name: /^Acciones de/ }).click();
      await card.getByRole("menuitem", { name: "Cambiar de personaje" }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText("¿Qué fue de Shallan?")).toBeVisible();
      await dialog.getByRole("radio", { name: /Cayó/ }).check();
      await dialog.getByLabel(/Epitafio/).fill("Dibujó hasta el final.");
      await dialog.getByLabel("Nombre del nuevo personaje").fill("Velo");
      await expect(dialog.getByText("Las tiradas de Shallan siguen siendo suyas; las nuevas irán a Velo.")).toBeVisible();
      await expectNoBlockingViolations(page, '[role="dialog"]');
      await dialog.getByRole("button", { name: "Guardar cambio" }).click();

      await expect(dialog).toBeHidden();
      await expect(card.getByText("Velo", { exact: true })).toBeVisible();
      await card.getByText("Personajes anteriores (1)").click();
      await expect(card.getByText("Shallan", { exact: true })).toBeVisible();
      await expect(card.getByText("«Dibujó hasta el final.»")).toBeVisible();
    });

    test("the log form offers «Añadir personaje» only where she has none", async ({ page }) => {
      await page.goto("/rolls");
      await page.getByRole("button", { name: "Anotar" }).first().click();
      const dialog = page.getByRole("dialog");
      const campaign = dialog.getByLabel("Campaña");

      await campaign.selectOption({ label: "Academia" });
      await expect(dialog.getByRole("button", { name: "Añadir personaje" })).toBeHidden();
      await campaign.selectOption({ label: "Vampiro" });
      await expect(dialog.getByRole("button", { name: "Añadir personaje" })).toBeVisible();
    });
  });

  test.describe("as Paola (DM)", () => {
    test.use({ storageState: storageStatePath("paola") });

    test("has no character of her own, and sees her players' on the players page", async ({ page }) => {
      await page.goto("/campaigns");
      const card = page.getByRole("listitem").filter({ hasText: "Academia" }).first();
      await expect(card.getByText("Tu personaje")).toBeHidden();

      await card.getByRole("link", { name: "Jugadores" }).click();
      const ana = page.getByRole("listitem").filter({ hasText: "Ana" });
      // The players page compiles on its first visit in the dev server.
      await expect(ana.getByText("Velo", { exact: true })).toBeVisible({ timeout: 90_000 });
      const paola = page.getByRole("listitem").filter({ hasText: "Paola" });
      await expect(paola.getByRole("button", { name: /Añadir personaje/ })).toHaveCount(0);
      await expect(ana.getByRole("button", { name: "Cambiar de personaje: Ana" })).toBeVisible();
      // Hovering "Siempre opcional" turns its background brand-soft, under which its
      // ink-muted text drops below 4.5:1 (existing token issue, RW-06): check at rest.
      await page.mouse.move(0, 0);
      await expectNoBlockingViolations(page);
    });
  });
});
