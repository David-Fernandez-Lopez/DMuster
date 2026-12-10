import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-32 · Editar nombre e iniciales: the pencil in the profile header, validation under the fields, and the change showing on
// other screens without reloading by hand. Ana is a plain player; her name and initials are put back at the end.
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("ana"), viewport: { width: 390, height: 900 } });

const pencil = (page: Page) => page.getByRole("button", { name: "Editar nombre e iniciales" });

/** Opens /profile and the editing panel, retrying the click until the page has hydrated. */
async function openPanel(page: Page) {
  await page.goto("/profile");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 90_000 });
  await expect(async () => {
    await pencil(page).click();
    await expect(page.getByRole("dialog", { name: "Tu nombre" })).toBeVisible({ timeout: 1000 });
  }).toPass();
  return page.getByRole("dialog", { name: "Tu nombre" });
}

test("renames, sets initials, and shows them on other screens", async ({ page }) => {
  const panel = await openPanel(page);
  try {
    // Refused values show under their field and nothing is saved.
    await panel.getByLabel("Iniciales").fill("A1");
    await panel.getByRole("button", { name: "Guardar" }).click();
    await expect(panel.getByRole("alert")).toContainText("una o dos letras");
    await expect(panel.getByLabel("Iniciales")).toHaveAttribute("aria-invalid", "true");
    await panel.getByLabel("Iniciales").fill("");
    await panel.getByLabel("Nombre").fill("<b>Ana</b>");
    await panel.getByRole("button", { name: "Guardar" }).click();
    await expect(panel.getByRole("alert")).toBeVisible();

    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include('[role="dialog"]').analyze();
      expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    }
    await page.screenshot({ path: "artifacts/shots/rw32/profile-panel.png" });

    // A valid change: the preview follows the typing, saving closes, says so, and the header changes without a reload.
    await panel.getByLabel("Nombre").fill("Ana Prueba");
    await panel.getByLabel("Iniciales").fill("xy");
    await panel.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("dialog", { name: "Tu nombre" })).toBeHidden({ timeout: 60_000 });
    await expect(page.getByRole("status")).toContainText("Cambios guardados");
    await expect(page.getByRole("heading", { level: 1, name: "Ana Prueba" })).toBeVisible();
    await expect(page.locator("main").getByText("XY", { exact: true }).first()).toBeVisible();
    await page.screenshot({ path: "artifacts/shots/rw32/profile-saved.png" });

    // Another screen reads the new name and letters (Ana's own campaign, players tab).
    await page.goto("/campaigns");
    await page.locator('a[href^="/campaigns/"]').filter({ hasText: "Academia" }).first().click();
    await page.getByRole("link", { name: /Jugadores/ }).click();
    await expect(page.getByText("Ana Prueba").first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("XY", { exact: true }).first()).toBeVisible();
  } finally {
    // Put it back: the other specs know her as «Ana» with the letter taken from her name.
    const back = await openPanel(page);
    await back.getByLabel("Nombre").fill("Ana");
    await back.getByLabel("Iniciales").fill("");
    await back.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ana", exact: true })).toBeVisible({ timeout: 60_000 });
  }
});

test("cancelling leaves the name as it was", async ({ page }) => {
  const panel = await openPanel(page);
  await panel.getByLabel("Nombre").fill("Otro nombre");
  await panel.getByRole("button", { name: "Cancelar" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Ana", exact: true })).toBeVisible();
  const reopened = await openPanel(page);
  await expect(reopened.getByLabel("Nombre")).toHaveValue("Ana");
});
