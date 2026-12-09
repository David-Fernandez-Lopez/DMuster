import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Locator, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-30 · a session says how and where it is played: edit it on the seeded Academia session, see it in the day panel,
// Próximas partidas, the campaign's Resumen and the calendar feed, and find it again as the start of the next confirmation.
test.setTimeout(240_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("paola") });

const PLACE = "Casa de Paola, piso 2";

/**
 * Opens the panel of the nth playable day from today, from the calendar's list (the seeded session is on the first one).
 *
 * @param {Page} page - The page.
 * @param {number} nth - Which playable day, counting from the seeded session's.
 * @returns {Promise<Locator>} The panel.
 */
async function openDay(page: Page, nth: number): Promise<Locator> {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/");
  const view = page.getByRole("group", { name: "Vista del calendario" }).getByRole("button", { name: "Lista" });
  await expect(view).toBeVisible({ timeout: 90_000 });
  await expect(async () => {
    await view.click();
    await expect(view).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  const rows = page.locator("[data-calendar-list] [data-day]");
  const seeded = rows.filter({ hasText: "Partida de Academia" }).first();
  const index = (await seeded.count())
    ? await seeded.evaluate((row) => [...document.querySelectorAll("[data-calendar-list] [data-day]")].indexOf(row))
    : 0;
  await rows.nth(index + nth).click();
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  return panel;
}

test("a session's mode and place are set, shown everywhere and carried into the next confirmation", async ({ page }) => {
  // Edit the seeded session.
  let panel = await openDay(page, 0);
  const card = panel.locator("[data-campaign-card]").filter({ has: page.getByRole("heading", { name: "Academia" }) });
  await expect(card).toBeVisible();
  await expect(card.locator("[data-session-place]")).toHaveCount(0);
  await expect(async () => {
    await card.getByRole("button", { name: "Editar partida" }).click();
    await expect(card.getByRole("group", { name: "Modalidad" })).toBeVisible({ timeout: 1000 });
  }).toPass();
  // The seeded 17:00 – 21:00 shows as a start and an end; moving the start moves the end.
  await expect(card.getByLabel("Hora de inicio")).toHaveValue("17:00");
  await expect(card.getByLabel("Hora de fin")).toHaveValue("21:00");
  await card.getByLabel("Hora de inicio").fill("18:00");
  await expect(card.getByLabel("Hora de fin")).toHaveValue("22:00");
  await card.getByLabel("Hora de inicio").fill("17:00");
  await expect(card.getByLabel("Hora de fin")).toHaveValue("21:00");
  await card.getByRole("button", { name: "Online", exact: true }).click();
  await card.getByLabel("Lugar (opcional)").fill(PLACE);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).include("[data-campaign-card]").analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  await card.getByRole("button", { name: "Guardar" }).click();
  await expect(card.locator("[data-session-place]")).toHaveText(`Online · ${PLACE}`, { timeout: 30_000 });
  await panel.screenshot({ path: "artifacts/shots/rw30/day-panel.png" });

  // The next playable day starts its confirmation from it, whether it is viable or has to be forced.
  panel = await openDay(page, 1);
  const next = panel.locator("[data-campaign-card]").filter({ has: page.getByRole("heading", { name: "Academia" }) });
  await expect(next).toBeVisible();
  if (!(await next.getByRole("button", { name: "Confirmar partida" }).count())) {
    await next.locator("summary").click().catch(() => undefined);
    await next.getByRole("button", { name: "Acciones del día" }).click();
    await page.getByRole("menuitem", { name: /Forzar partida/ }).click();
    const dialog = page.getByRole("dialog", { name: /Forzar la partida/ });
    // The confirming DM always attends, so is not offered as a choice; the time is a start and an end.
    await expect(dialog.getByRole("button", { name: "paola" })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "david" })).toHaveCount(1);
    await expect(dialog.getByLabel("Hora de inicio")).toBeVisible();
    await expect(dialog.getByLabel("Hora de fin")).toBeDisabled();
    await dialog.getByLabel("Hora de inicio").fill("18:30");
    await expect(dialog.getByLabel("Hora de fin")).toHaveValue("22:30");
    await dialog.getByLabel("Hora de inicio").fill("");
    await expect(dialog.getByLabel("Lugar (opcional)")).toHaveValue(PLACE);
    await expect(dialog.getByRole("button", { name: "Online", exact: true })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
  } else {
    await next.getByRole("button", { name: "Confirmar partida" }).click();
    await expect(next.getByLabel("Lugar (opcional)")).toHaveValue(PLACE);
    await expect(next.getByRole("button", { name: "Online", exact: true })).toHaveAttribute("aria-pressed", "true");
  }

  // Próximas partidas and the campaign's Resumen.
  await page.goto("/sessions");
  await expect(page.locator("[data-session-place]").filter({ hasText: PLACE }).first()).toBeVisible({ timeout: 90_000 });
  await page.goto("/campaigns");
  await page.locator("main").getByRole("link", { name: "Academia", exact: true }).first().click();
  await expect(page.locator("[data-session-place]").filter({ hasText: PLACE })).toBeVisible({ timeout: 90_000 });

  // The calendar feed carries it as LOCATION.
  await page.goto("/profile");
  const openApp = page.getByRole("link", { name: "Abrir en mi app de calendario" });
  await expect(async () => {
    const generate = page.getByRole("button", { name: "Generar enlace de calendario" });
    if (await generate.isVisible()) await generate.click();
    await expect(openApp).toBeVisible({ timeout: 5000 });
  }).toPass();
  const href = (await openApp.getAttribute("href"))!;
  const ics = await (await page.request.get(new URL(href.replace(/^webcal:/, "http:")).pathname)).text();
  expect(ics).toContain("LOCATION:Casa de Paola\\, piso 2");
  expect(ics).toContain("Modalidad: Online");

  // Put the seeded session back as it was: other specs read it.
  panel = await openDay(page, 0);
  const again = panel.locator("[data-campaign-card]").filter({ has: page.getByRole("heading", { name: "Academia" }) });
  await expect(async () => {
    await again.getByRole("button", { name: "Editar partida" }).click();
    await expect(again.getByRole("group", { name: "Modalidad" })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(again.getByLabel("Lugar (opcional)")).toHaveValue(PLACE);
  await expect(again.getByLabel("Hora de fin")).toHaveValue("21:00");
  await again.getByRole("button", { name: "Online", exact: true }).click();
  await again.getByLabel("Lugar (opcional)").fill("");
  await again.getByRole("button", { name: "Guardar" }).click();
  await expect(again.locator("[data-session-place]")).toHaveCount(0, { timeout: 30_000 });
});

test("the place is one line of at most 120 characters", async ({ page }) => {
  await page.goto("/");
  const post = (extra: object) =>
    page.request.post("/api/sessions", { data: { campaignId: "nope", date: "2026-12-18", ...extra } });
  for (const [extra, error] of [
    [{ mode: "HYBRID" }, "sessions.errors.invalidMode"],
    [{ location: "x".repeat(121) }, "sessions.errors.locationTooLong"],
    [{ location: "a\nb" }, "sessions.errors.invalidLocation"],
  ] as const) {
    const response = await post(extra);
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe(error);
  }
});
