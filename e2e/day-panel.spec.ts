import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Locator, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-21 · the day's panel: the answer, confirmed sessions, what needs you, and the rest folded. On the first weekend day
// ahead the seed has Academia confirmed; Paola runs it and Vampiro.
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("paola") });

/**
 * Opens the panel of the nth playable day from today, from the calendar's list.
 *
 * @param {Page} page - The page.
 * @param {number} width - Viewport width.
 * @param {number} nth - Which day of the list.
 * @returns {Promise<Locator>} The panel.
 */
async function openDay(page: Page, width: number, nth = 0): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
  const view = page.getByRole("group", { name: "Vista del calendario" }).getByRole("button", { name: "Lista" });
  await expect(view).toBeVisible({ timeout: 90_000 });
  await expect(async () => {
    await view.click();
    await expect(view).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  // The seeded session is on the first Friday, Saturday or Sunday ahead; a holiday may come before it.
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

test("the confirmed session comes first, open, with who is coming", async ({ page }) => {
  const panel = await openDay(page, 390);
  await expect(panel.getByText(/1 confirmada/)).toBeVisible();
  await expect(panel.getByText("Tu respuesta · vale para todas tus campañas")).toBeVisible();

  const first = panel.locator("[data-campaign-card]").first();
  await expect(first).toHaveAttribute("open", "");
  await expect(first.getByRole("heading", { name: "Academia" })).toBeVisible();
  await expect(first.getByText("17:00 – 21:00")).toBeVisible();
  await expect(first.getByText(/^Juegan 5/)).toBeVisible();
  // The list is folded until asked for.
  await expect(first.getByRole("button", { name: /^Quitar / })).toHaveCount(0);
  await first.getByText("Gestionar asistentes").click();
  await expect(first.getByRole("button", { name: /^Quitar / }).first()).toBeVisible();
  await expect(first.getByRole("link", { name: "Ver campaña" })).toBeVisible();
});

test("the campaigns you run stay in view; the ones that cannot happen are folded", async ({ page }) => {
  const panel = await openDay(page, 390);
  const others = panel.locator("[data-other-campaigns]");
  await expect(others).not.toHaveAttribute("open", "");
  // Vampiro shares players with the confirmed session, but Paola runs it.
  const vampiro = panel.locator("[data-day-campaigns] > [data-campaign-card]").filter({ hasText: "Vampiro" });
  await expect(vampiro).toBeVisible();
  await vampiro.locator("summary").click();
  await expect(vampiro.getByText(/^Eres máster · necesitas 3 de 3/)).toBeVisible();
  await expect(vampiro.getByRole("button", { name: "Confirmar partida" })).toHaveCount(0);
  await others.locator("summary").first().click();
  await expect(others.locator("[data-campaign-card]").first()).toBeVisible();
});

test("the four answers fit on one line each", async ({ page }) => {
  const panel = await openDay(page, 390);
  const heights = await panel.locator("button.dm-status > span").evaluateAll((words) => words.map((w) => w.getClientRects().length));
  expect(heights).toEqual([1, 1, 1, 1]);
});

test("a member's row names the player and their character", async ({ page }) => {
  const panel = await openDay(page, 390, 1);
  const academia = panel.locator("[data-campaign-card]").filter({ hasText: "Academia" });
  if (!(await academia.getAttribute("open"))?.length && !(await academia.getByText("· Lift").isVisible())) {
    await academia.locator("summary").first().click();
  }
  await expect(academia.getByText("· Lift")).toBeVisible();
  await expect(academia.getByText("· sin personaje").first()).toBeVisible();
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: the unfolded panel fits and passes axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const width of [320, 390, 1280]) {
      const panel = await openDay(page, width);
      await panel.getByText("Gestionar asistentes").click();
      await panel.locator("[data-other-campaigns] > summary").click();
      const overflow = await panel.evaluate((el) =>
        [...el.querySelectorAll("*")].some((child) => child.getBoundingClientRect().right > el.getBoundingClientRect().right + 1),
      );
      expect(overflow, `${width}px`).toBe(false);
      await page.screenshot({ path: `artifacts/shots/rw21/day-${width}-${colorScheme}.png` });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .include('[role="dialog"]')
        .analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
  });
}
