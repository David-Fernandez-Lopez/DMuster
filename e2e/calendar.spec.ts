import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-20 · the calendar: the summary strip, Lista / Mes, the list of playable days and the framed month.
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("paola") });

const list = (page: Page) => page.locator("[data-calendar-list]");
const grid = (page: Page) => page.locator("[data-month-grid]");
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const view = (page: Page, name: string) => page.getByRole("group", { name: "Vista del calendario" }).getByRole("button", { name });

/** Opens the calendar and waits until the client has chosen a view. */
async function open(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("group", { name: "Vista del calendario" }).locator('[aria-pressed="true"]')).toBeVisible({
    timeout: 90_000,
  });
}

test("a phone gets the list, a desktop the month, and the choice is remembered", async ({ page }) => {
  await open(page, 390);
  await expect(list(page)).toBeVisible();
  await expect(grid(page)).toHaveCount(0);
  expect(await overflow(page)).toBe(0);
  // The controls are above the days.
  const controls = await page.getByRole("group", { name: "Vista del calendario" }).boundingBox();
  expect(controls!.y).toBeLessThan((await list(page).boundingBox())!.y);

  await view(page, "Mes").click();
  await expect(grid(page)).toBeVisible();
  await expect(list(page)).toHaveCount(0);
  expect(await overflow(page)).toBe(0);
  await page.reload();
  await expect(grid(page)).toBeVisible({ timeout: 90_000 });

  // Each size keeps its own: the desktop is still on its default, and its choice leaves the phone's alone.
  await open(page, 1280);
  await expect(grid(page)).toBeVisible();
  await view(page, "Lista").click();
  await expect(list(page)).toBeVisible();
  await open(page, 390);
  await expect(grid(page)).toBeVisible();
});

test("the controls stay inside the wooden frame, however narrow", async ({ page }) => {
  for (const width of [320, 335, 390]) {
    await open(page, width);
    const filters = page.getByRole("button", { name: /^Filtros/ }).filter({ visible: true });
    const frame = await page.locator("section", { has: filters }).last().boundingBox();
    const button = await filters.boundingBox();
    const next = await page.getByRole("link", { name: "Mes siguiente" }).boundingBox();
    expect(next!.x + next!.width).toBeLessThanOrEqual(frame!.x + frame!.width - 4);
    expect(button!.x + button!.width).toBeLessThanOrEqual(frame!.x + frame!.width - 4);
    expect(await overflow(page)).toBe(0);
    // «Hoy» and «Filtros» share a line; Lista / Mes has the next one.
    const today = await page.getByRole("link", { name: "Hoy", exact: true }).filter({ visible: true }).boundingBox();
    const views = await page.getByRole("group", { name: "Vista del calendario" }).boundingBox();
    expect(today!.y).toBe(button!.y);
    expect(Math.abs(today!.width - button!.width)).toBeLessThanOrEqual(1);
    expect(views!.y).toBeGreaterThanOrEqual(button!.y + button!.height);
  }
});

test("the list has only playable days, from today, and opens the day", async ({ page }) => {
  await open(page, 390);
  const days = await list(page).locator("[data-day]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-day")!));
  const holidays = new Set(["2026-07-15", "2026-08-06"]);
  const today = new Date().toISOString().slice(0, 10);
  for (const day of days) {
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    expect([5, 6, 0].includes(weekday) || holidays.has(day) || (await page.getByText(/^Festivo ·/).count()) > 0).toBe(true);
    expect(day >= today).toBe(true);
  }
  const past = page.getByRole("button", { name: "Ver días anteriores" });
  if (await past.count()) {
    await past.click();
    expect(await list(page).locator("[data-day]").count()).toBeGreaterThan(days.length);
  }
  await list(page).locator("[data-day]").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("the month narrows Monday to Thursday, never paints a cell with a campaign's colour and opens the day", async ({ page }) => {
  await open(page, 1280);
  const widths = await grid(page).evaluate((el) => [...el.children].slice(0, 7).map((c) => c.getBoundingClientRect().width));
  // A column with a holiday in view is wide; the others of Monday to Thursday are not.
  expect(Math.min(...widths.slice(0, 4))).toBeLessThan(widths[4] * 0.7);
  const backgrounds = await grid(page).locator("[data-day]").evaluateAll((cells) => cells.map((c) => c.getAttribute("style")));
  expect(backgrounds.every((style) => style === null)).toBe(true);
  await grid(page).locator("[data-day]").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a phone's month shows three pills a day at most, seals included, then «…»", async ({ page }) => {
  await open(page, 390);
  await view(page, "Mes").click();
  const counts = await grid(page)
    .locator("[data-day]")
    .evaluateAll((cells) =>
      cells.map((cell) => // A state pill is the round one with a two-letter tag; a seal carries its screen-reader words.
        [...cell.querySelectorAll(".rounded-full, .bg-brand.text-on-brand")].filter(
          (pill) => pill.checkVisibility() && (pill.textContent?.trim().length ?? 0) >= 2,
        ).length),
    );
  expect(Math.max(...counts)).toBeLessThanOrEqual(3);
});

test("the strip leads to the days to answer", async ({ page }) => {
  await open(page, 390);
  await page.locator("[data-summary-strip]").getByRole("link", { name: /por responder/ }).click();
  await expect(page).toHaveURL(/\/availability/, { timeout: 90_000 });
});

test("«Tal vez» shows untouched, and the filter can take it away", async ({ page }) => {
  await open(page, 390);
  // The pills' words, not «Tu respuesta: Tal vez», which the filter leaves alone.
  const maybe = list(page).locator(".sr-only").filter({ hasText: /^(?!Tu respuesta).*: Tal vez$/ });
  await expect(maybe.first()).toBeAttached();
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Tal vez" }).click();
  await panel.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("button", { name: "Filtros (1)" })).toBeVisible();
  await expect(maybe).toHaveCount(0);
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: both views pass axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const width of [390, 1280]) {
      await open(page, width);
      await page.waitForTimeout(400); // the segments fade to their colour
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("nextjs-portal")
        .include("main")
        .analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
  });
}
