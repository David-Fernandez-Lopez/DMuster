import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-25 · Festivos: one day or a range, who added each, past ones folded. The seed has one weekday holiday, added by Paola.
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("paola") });

const trash = (page: Page) => page.getByRole("button", { name: /^Quitar festivo:/ });

/** The Thursday at least `weeks` weeks ahead, "YYYY-MM-DD" plus some days. */
function thursday(weeks: number, plus = 0): string {
  const day = new Date();
  day.setUTCDate(day.getUTCDate() + weeks * 7);
  while (day.getUTCDay() !== 4) day.setUTCDate(day.getUTCDate() + 1);
  day.setUTCDate(day.getUTCDate() + plus);
  return day.toISOString().slice(0, 10);
}

async function open(page: Page, width = 390): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/holidays");
  await expect(page.getByRole("heading", { name: "Próximos" })).toBeVisible({ timeout: 90_000 });
}

/** Removes through the API every holiday on the given days, so the seed stays as it was. */
async function remove(page: Page, days: string[]): Promise<void> {
  const list = (await (await page.request.get("/api/holidays")).json()).data as { id: string; date: string }[];
  for (const holiday of list.filter((item) => days.includes(item.date))) {
    await page.request.delete(`/api/holidays/${holiday.id}`);
  }
}

test("adds a range, only the weekdays, and warns when removing a day someone answered", async ({ page }) => {
  // Thursday to the next Monday: Thursday and Monday are stored, the weekend is playable anyway.
  const [from, to] = [thursday(8), thursday(8, 4)];
  await open(page);
  await expect(page.getByText("Añadido por ti")).toHaveCount(1);
  try {
    await expect(async () => {
      await page.getByRole("button", { name: "Varios días" }).click();
      await expect(page.getByLabel("Desde")).toBeVisible({ timeout: 1000 });
    }).toPass();
    await page.getByLabel("Desde").fill(from);
    await page.getByLabel("Hasta").fill(to);
    await expect(page.getByRole("status").filter({ hasText: "Pasan a ser jugables" })).toContainText("ya lo son");
    await page.screenshot({ path: "artifacts/shots/rw25/holidays-range.png", fullPage: true });
    const before = await trash(page).count();
    await page.getByRole("button", { name: "Añadir 2 días" }).click();
    await expect(trash(page)).toHaveCount(before + 2, { timeout: 60_000 });

    await page.request.put(`/api/availability/${from}`, { data: { status: "YES" } });
    await page.reload();
    const longDay = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
      new Date(`${from}T00:00:00Z`),
    );
    await page.getByRole("button", { name: `Quitar festivo: ${longDay}` }).click();
    await expect(page.getByRole("dialog")).toContainText("1 jugador ya respondió ese día");
    await page.getByRole("dialog").getByRole("button", { name: "Quitar festivo" }).click();
    await expect(trash(page)).toHaveCount(before + 1, { timeout: 60_000 });
  } finally {
    await page.request.delete(`/api/availability/${from}`);
    await remove(page, [from, to]);
  }
});

test("past holidays are folded", async ({ page }) => {
  const old = thursday(-10);
  await open(page);
  expect((await page.request.post("/api/holidays", { data: { date: old } })).ok()).toBe(true);
  try {
    await page.reload();
    const toggle = page.getByRole("button", { name: /^Anteriores \(\d+\)$/ });
    await expect(toggle).toBeVisible({ timeout: 60_000 });
    const before = await trash(page).count();
    await expect(async () => {
      await toggle.click();
      expect(await trash(page).count()).toBeGreaterThan(before);
    }).toPass();
    await page.getByRole("button", { name: "Plegar" }).click();
    await expect(trash(page)).toHaveCount(before);
  } finally {
    await remove(page, [old]);
  }
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: fits a phone and passes axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const width of [320, 390]) {
      await open(page, width);
      await expect(async () => {
        await page.getByRole("button", { name: "Varios días" }).click();
        await expect(page.getByLabel("Desde")).toBeVisible({ timeout: 1000 });
      }).toPass();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      await page.screenshot({ path: `artifacts/shots/rw25/holidays-${width}-${colorScheme}.png`, fullPage: true });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include("main").analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
  });
}
