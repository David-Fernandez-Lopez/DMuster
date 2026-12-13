import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-23 · «Próximas partidas»: compact cards, joining and leaving, and the master's panel. The seed has Academia confirmed on
// the first weekend day ahead with everyone signed up and answering Sí; Paola runs it.
test.setTimeout(180_000); // pages compile on first visit in the dev server

const card = (page: Page) => page.locator("main li[data-session]").filter({ hasText: "Academia" }).first();

/** Opens the screen and waits for the first card. */
async function open(page: Page, width = 390): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/sessions");
  await expect(card(page)).toBeVisible({ timeout: 90_000 });
}

test.describe("a player", () => {
  test.use({ storageState: storageStatePath("ana") });

  test("sees the session at a glance and the campaign one tap away", async ({ page }) => {
    await open(page);
    await expect(card(page)).toContainText("17:00 – 21:00");
    await expect(card(page)).toContainText("Pathfinder 2e Remaster · Máster: Paola");
    await expect(card(page)).toContainText("Juegan 5:");
    await expect(card(page)).toContainText("Adri· Lift");
    await expect(card(page)).toContainText("Paola· máster");
    await card(page).getByRole("link", { name: "Academia", exact: true }).click();
    await expect(page).toHaveURL(/\/campaigns\/[^/]+$/, { timeout: 90_000 });
  });

  test("leaves and joins from here, with Undo, a warning or the answer buttons as it fits", async ({ page }) => {
    await open(page);
    const leave = card(page).getByRole("button", { name: "Desapuntarme" });
    const join = card(page).getByRole("button", { name: "Apuntarme" });

    // Her answer is Sí: leaving is immediate and can be undone.
    await leave.click();
    await expect(join).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(leave).toBeVisible({ timeout: 60_000 });

    // With a No she could not come back, so it asks first; then the card offers the answer, and joining.
    const iso = await seededDay(page);
    await page.request.put(`/api/availability/${iso}`, { data: { status: "NO" } });
    await open(page);
    await leave.click();
    const dialog = page.getByRole("dialog", { name: "¿Desapuntarte de la partida?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Desapuntarme" }).click();
    await expect(card(page)).toContainText("Responde Sí u Online para apuntarte.", { timeout: 60_000 });
    await card(page).getByRole("button", { name: "Sí", exact: true }).click();
    await expect(join).toBeVisible({ timeout: 60_000 });
    await join.click();
    await expect(leave).toBeVisible({ timeout: 60_000 });
  });
});

/** The seeded session's day: the first Friday, Saturday or Sunday from today on (today included, like the seed). */
async function seededDay(page: Page): Promise<string> {
  return page.evaluate(() => {
    const date = new Date();
    while (![5, 6, 0].includes(date.getUTCDay())) date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
  });
}

test.describe("the master", () => {
  test.use({ storageState: storageStatePath("paola") });

  test("manages attendees in a panel and cancels from the ⋯", async ({ page }) => {
    await open(page);
    await expect(card(page)).toContainText("eres máster");
    await card(page).getByRole("button", { name: "Ver quién falta" }).click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByRole("button", { name: "Quitar Ana" })).toBeVisible();
    // The only master signed up cannot be taken off.
    await expect(panel.getByRole("button", { name: "Quitar Paola" })).toHaveCount(0);
    await panel.getByRole("button", { name: "Cerrar" }).click();

    await card(page).getByRole("button", { name: "Acciones de la partida" }).click();
    await expect(page.getByRole("menuitem", { name: "Gestionar asistentes" })).toBeVisible();
    await page.getByRole("menuitem", { name: "Cancelar partida" }).click();
    const confirm = page.getByRole("dialog", { name: /¿Cancelar/ });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Cancelar", exact: true }).click();
  });

  for (const colorScheme of ["dark", "light"] as const) {
    test(`${colorScheme}: the cards fit in their columns and pass axe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      for (const [width, columns] of [[320, 1], [390, 1], [1100, 2], [1440, 3]]) {
        await open(page, width);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
        const tracks = await page.locator("main > ul").evaluate((ul) => getComputedStyle(ul).gridTemplateColumns.split(" ").length);
        expect(tracks, `${width}px`).toBe(columns);
        await page.screenshot({ path: `artifacts/shots/rw23/sessions-${width}-${colorScheme}.png` });
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .include("main")
          .analyze();
        const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
      }
    });
  }
});
