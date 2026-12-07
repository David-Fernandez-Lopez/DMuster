import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-15 · a campaign's own page: wooden header, route tabs, who sees what, and the read-only archived campaign.
test.setTimeout(240_000); // pages compile on first visit in the dev server

/**
 * Opens a campaign from the list by its name and returns its address.
 *
 * @param {Page} page - Signed-in page (desktop width, so both columns of the list are open).
 * @param {string} name - The campaign's name.
 * @returns {Promise<string>} `/campaigns/<id>`.
 */
async function openCampaign(page: Page, name: string): Promise<string> {
  await page.goto("/campaigns");
  await page.locator("main").getByRole("link", { name, exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 90_000 });
  return new URL(page.url()).pathname;
}

const tabs = (page: Page) => page.getByRole("navigation", { name: "Secciones de la campaña" });

test.describe("as a DM", () => {
  test.use({ storageState: storageStatePath("paola"), viewport: { width: 1280, height: 900 } });

  test("header, four tabs that are links, aria-current follows and Back works", async ({ page }) => {
    const base = await openCampaign(page, "Academia");
    await expect(page.locator(".dm-wood").filter({ hasText: "Academia" })).toContainText(/Máster: Paola \(tú\) · \d+ jugadores/);
    await expect(tabs(page).getByRole("link")).toHaveText(["Resumen", "Jugadores", "Críticos y pifias", "Ajustes"]);
    await expect(tabs(page).getByRole("link", { name: "Resumen" })).toHaveAttribute("aria-current", "page");

    await tabs(page).getByRole("link", { name: "Jugadores" }).click();
    await expect(page).toHaveURL(`${base}/players`, { timeout: 90_000 });
    await expect(tabs(page).getByRole("link", { name: "Jugadores" })).toHaveAttribute("aria-current", "page");
    await expect(tabs(page).getByRole("link", { name: "Resumen" })).not.toHaveAttribute("aria-current", "page");
    await tabs(page).getByRole("link", { name: "Ajustes" }).click();
    await expect(page).toHaveURL(`${base}/settings`, { timeout: 90_000 });

    await page.goBack();
    await expect(page).toHaveURL(`${base}/players`);
    await expect(tabs(page).getByRole("link", { name: "Jugadores" })).toHaveAttribute("aria-current", "page");
  });

  test("the old edit address lands on Ajustes", async ({ page }) => {
    const base = await openCampaign(page, "Academia");
    await page.goto(`${base}/edit`);
    await expect(page).toHaveURL(`${base}/settings`);
  });

  for (const colorScheme of ["dark", "light"] as const) {
    for (const width of [390, 1280]) {
      test(`${colorScheme}, ${width} px: header and tabs pass axe`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        const base = await openCampaign(page, "Academia");
        await page.setViewportSize({ width, height: 900 });
        await page.goto(base);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .exclude("nextjs-portal")
          .include("main")
          .analyze();
        const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
      });
    }
  }

  test("an archived campaign shows the seal and is read-only everywhere", async ({ page }) => {
    const base = await openCampaign(page, "Vampiro");
    await page.goto(`${base}/settings`);
    await page.getByRole("button", { name: "Archivar", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Archivar campaña" }).click();
    const unarchive = page.getByRole("button", { name: "Desarchivar" });
    await expect(page.getByText("es de solo lectura")).toBeVisible({ timeout: 90_000 });

    try {
      await expect(page.locator(".dm-wood").filter({ hasText: "Vampiro" })).toContainText("Archivada");
      await expect(unarchive).toBeVisible();
      await expect(page.getByRole("textbox", { name: "Nombre", exact: true })).toHaveCount(0); // no form

      await page.goto(`${base}/players`);
      await expect(page.getByRole("heading", { name: /^En la mesa/ })).toBeVisible();
      await expect(page.getByRole("button", { name: /Acciones sobre|personaje|Invitar|jugadores/i })).toHaveCount(0);

      await page.goto(`${base}/rolls?vista=lista`);
      await expect(page.getByRole("listitem").filter({ hasText: "Anotado por" }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: /^(Anotar|Editar|Eliminar)$/ })).toHaveCount(0);
    } finally {
      await page.goto(`${base}/settings`);
      await unarchive.click();
      await expect(page.getByRole("textbox", { name: "Nombre", exact: true })).toBeVisible({ timeout: 90_000 });
    }
  });
});

test.describe("as a player", () => {
  test.use({ storageState: storageStatePath("ana"), viewport: { width: 1280, height: 900 } });

  test("three tabs, a read-only player list, and Ajustes is 404", async ({ page }) => {
    const base = await openCampaign(page, "Academia");
    await expect(tabs(page).getByRole("link")).toHaveText(["Resumen", "Jugadores", "Críticos y pifias"]);

    await page.goto(`${base}/players`);
    await expect(page.getByRole("heading", { name: /^En la mesa/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Acciones sobre|personaje|Invitar|jugadores/i })).toHaveCount(0);

    expect((await page.goto(`${base}/settings`))!.status()).toBe(404);
  });

  test("a campaign that is not theirs is 404", async ({ page }) => {
    expect((await page.goto("/campaigns/does-not-exist"))!.status()).toBe(404);
  });
});
