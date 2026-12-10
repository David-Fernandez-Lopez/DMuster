import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { campaignPath } from "./campaigns";
import { storageStatePath } from "./env";

// RW-19 · the one campaign form (create and edit) and Ajustes' danger zone. The campaign created here is deleted at the end,
// so the other specs keep the seeded set.
test.setTimeout(240_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("paola") });

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/**
 * Serious accessibility violations of the page's main content.
 *
 * @param {Page} page - The page.
 * @returns {Promise<string[]>} One line per violation.
 */
async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .include("main")
    .analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`);
}

test("create, invite, edit, lock, leave and delete", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/campaigns/new");
  const name = page.getByRole("textbox", { name: "Nombre", exact: true });
  const tag = page.getByRole("textbox", { name: "Etiqueta", exact: true });
  const create = page.getByRole("button", { name: "Crear y añadir jugadores" });
  await expect(create).toBeVisible({ timeout: 90_000 });
  expect(await overflow(page)).toBe(0);

  // Typing before hydration is lost, so retry until the suggestion follows.
  await expect(async () => {
    await name.fill("");
    await name.fill("Tierras Vacías");
    await expect(tag).toHaveValue("TV", { timeout: 1000 });
  }).toPass({ timeout: 60_000 });

  // Another campaign's colour is disabled and names its holder; one of the free ones comes chosen.
  await expect(page.getByRole("radio", { name: "En uso por AC" })).toBeDisabled();
  await expect(page.getByRole("radio", { checked: true })).toBeEnabled();
  // RW-36: eighteen colours are on offer, and the new ones (13–18) are free to pick.
  await expect(page.getByRole("radio")).toHaveCount(18);
  await expect(page.getByRole("radio", { name: /^Color 18/ })).toBeEnabled();

  await create.click();
  await expect(page.getByText("Elige un sistema, o «Sin sistema».")).toBeVisible();
  await expect(page).toHaveURL(/\/campaigns\/new$/);

  await page.getByRole("combobox", { name: "Sistema de juego" }).selectOption({ label: "Sin sistema" });
  await create.click();
  const panel = page.getByRole("dialog", { name: "Invitar a la mesa" });
  await expect(panel).toBeVisible({ timeout: 90_000 });
  const base = new URL(page.url()).pathname.replace(/\/players$/, "");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(new RegExp(`${base}/players$`));

  try {
    // Editing stays on Ajustes, says so and updates the header.
    await page.goto(`${base}/settings`);
    await expect(page.getByRole("heading", { name: "Zona de peligro" })).toBeVisible({ timeout: 90_000 });
    expect(await overflow(page)).toBe(0);
    await expect(page.getByRole("button", { name: "Salir…" })).toHaveCount(0); // the only DM
    await expect(async () => {
      await name.fill("Tierras Llenas");
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await expect(page.getByText("Cambios guardados")).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 90_000 });
    await expect(page).toHaveURL(new RegExp(`${base}/settings$`));
    await expect(page.locator(".dm-wood").filter({ hasText: "Tierras Llenas" })).toBeVisible();

    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.reload();
      await expect(page.getByRole("button", { name: "Guardar cambios" })).toBeEnabled({ timeout: 90_000 });
      expect(await violations(page)).toEqual([]);
    }

    // With a second DM, leaving is offered.
    const id = base.split("/").pop()!;
    await page.goto(`${base}/players?invite=1`);
    await panel.getByRole("button", { name: /Ana/ }).first().click();
    await expect(panel.getByRole("button", { name: /Ana/ })).toHaveCount(0, { timeout: 60_000 });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /Acciones sobre Ana/ }).click();
    await page.getByRole("menuitem", { name: "Hacer máster" }).click();
    const confirm = page.getByRole("dialog");
    await confirm.getByRole("button", { name: /máster/i }).click();
    await expect(confirm).toBeHidden({ timeout: 60_000 });
    await page.goto(`/campaigns/${id}/settings`);
    await expect(page.getByRole("button", { name: "Salir…" })).toBeVisible({ timeout: 90_000 });
  } finally {
    await page.goto(`${base}/settings`);
    await page.getByRole("button", { name: "Eliminar…" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Eliminar/ }).click();
    await expect(page).toHaveURL(/\/campaigns$/, { timeout: 90_000 });
  }
});

test("a campaign with rolls has its system locked", async ({ page }) => {
  await page.goto(`${await campaignPath(page, "Academia")}/settings`);
  const system = page.getByLabel("Sistema de juego");
  await expect(system).toHaveAttribute("readonly", "", { timeout: 90_000 });
  await expect(page.getByText("Bloqueado: ya hay tiradas anotadas.")).toBeVisible();
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: the new campaign page passes axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/campaigns/new");
    await expect(page.getByRole("button", { name: "Crear y añadir jugadores" })).toBeVisible({ timeout: 90_000 });
    expect(await violations(page)).toEqual([]);
  });
}
