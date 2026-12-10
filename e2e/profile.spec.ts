import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-26 · Perfil: header, index, four cards, and nothing that breaks something runs without a dialog.
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("paola") });

async function open(page: Page, width = 390): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/profile");
  await expect(page.getByRole("heading", { level: 1, name: "Paola" })).toBeVisible({ timeout: 90_000 });
}

/** Opens a ⋯ menu entry (retrying until the page has hydrated) and checks a dialog asks first. */
async function asks(page: Page, trigger: string, entry: string): Promise<void> {
  await expect(async () => {
    await page.getByRole("button", { name: trigger }).first().click();
    await expect(page.getByRole("menuitem", { name: entry })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByRole("menuitem", { name: entry }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();
}

test("the index jumps to its cards and the colour mode saves from its row", async ({ page }) => {
  await open(page);
  const index = page.getByRole("navigation", { name: "Secciones del perfil" });
  await expect(index.getByRole("link")).toHaveText(["Preferencias", "Calendario", "Seguridad", "Invitaciones"]);
  await index.getByRole("link", { name: "Seguridad" }).click();
  await expect(page.getByRole("heading", { name: "Seguridad" })).toBeInViewport();
  await expect(page.getByText(/sesi(ón abierta|ones abiertas)\./)).toBeVisible();

  const modes = page.getByRole("group", { name: "Modo daltónico" });
  await expect(modes.getByRole("radio")).toHaveCount(5);
  await expect(modes.locator("[data-swatch]")).toHaveCount(25);
  try {
    await expect(async () => {
      await modes.getByRole("radio", { name: "Deuteranopía" }).check();
      await expect(page.locator("html")).toHaveAttribute("data-color-vision", "deutan", { timeout: 1000 });
    }).toPass();
    await page.waitForLoadState("networkidle");
    await page.reload();
    await expect(modes.getByRole("radio", { name: "Deuteranopía" })).toBeChecked({ timeout: 60_000 });
  } finally {
    await modes.getByRole("radio", { name: "Desactivado" }).check();
    await expect(page.locator("html")).not.toHaveAttribute("data-color-vision", /./);
    await page.waitForLoadState("networkidle");
  }
});

test("the calendar link and invitations ask before breaking anything", async ({ page }) => {
  await open(page);
  const generate = page.getByRole("button", { name: "Generar enlace de calendario" });
  const openApp = page.getByRole("link", { name: "Abrir en mi app de calendario" });
  await expect(async () => {
    if (await generate.isVisible()) await generate.click();
    await expect(openApp).toBeVisible({ timeout: 5000 });
  }).toPass();
  await expect(openApp).toHaveAttribute("href", /^webcal:/);
  await asks(page, "Más acciones del enlace", "Generar enlace nuevo");

  const email = "invitada@example.test";
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByRole("button", { name: "Crear invitación" }).click();
  await expect(page.getByRole("heading", { name: /Pendientes · / })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("listitem").filter({ hasText: email })).toContainText("Caduca en 7 días");

  const trigger = `Acciones de la invitación a ${email}`;
  await page.getByRole("button", { name: trigger }).click();
  await page.getByRole("menuitem", { name: "Cancelar invitación", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar invitación", exact: true }).click();
  await expect(page.getByRole("button", { name: trigger })).toHaveCount(0, { timeout: 60_000 });
  await page.getByRole("button", { name: /^Caducadas y canceladas/ }).click();
  await expect(page.getByRole("listitem").filter({ hasText: email })).toContainText("Cancelada");

  await page.getByRole("button", { name: "Cerrar todas…" }).click();
  await expect(page.getByRole("dialog", { name: "¿Cerrar todas las sesiones?" })).toBeVisible();
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: fits a phone and passes axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const width of [320, 390]) {
      await open(page, width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      await page.screenshot({ path: `artifacts/shots/rw26/profile-${width}-${colorScheme}.png`, fullPage: true });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include("main").analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
  });
}
