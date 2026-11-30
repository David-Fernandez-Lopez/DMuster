import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// CR-05: cover, prologue, chapters I–IV and the year map on the development
// test page (/cronica/prueba?v=<sample variant>).
test.use({
  storageState: storageStatePath("paola"),
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});

/**
 * Opens the test page for a sample variant.
 *
 * @param {Page} page - Playwright page.
 * @param {string} variant - Sample player key.
 * @returns {Promise<void>}
 */
async function open(page: Page, variant: string): Promise<void> {
  await page.goto(`/cronica/prueba?v=${variant}`);
  await expect(page.getByTestId("card-1")).toBeVisible();
}

test("the campaign bars and the year map read as full sentences", async ({ page }) => {
  await open(page, "base");
  const bars = page.getByTestId("card-3").getByRole("img", { name: /\([A-Z]{2}\): \d+ partidas$/ });
  await expect(bars).toHaveCount(4);
  await expect(bars.first()).toHaveAccessibleName("La Corona Quebrada (CQ): 19 partidas");
  await expect(page.getByTestId("card-5").getByRole("img")).toHaveAccessibleName(
    "Mapa del año, solo días elegibles: 41 partidas; mes récord Marzo con 7.",
  );

  await open(page, "empate");
  await expect(page.getByTestId("card-5").getByRole("img")).toHaveAccessibleName(
    "Mapa del año, solo días elegibles: 41 partidas; mes récord Marzo y octubre con 6.",
  );
});

test("holidays are round, «2 or more» has a dot and the record month is underlined", async ({ page }) => {
  await open(page, "base");
  const map = page.getByTestId("card-5");

  const holiday = map.locator('[data-cell="holiday"]').first();
  expect(await holiday.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("50%");

  const many = map.locator('[data-cell="many"]').first();
  expect(await many.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("radial-gradient");

  const march = map.getByText("Mar", { exact: true }).locator("..");
  expect(await march.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("underline");
  const april = map.getByText("Abr", { exact: true }).locator("..");
  expect(await april.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
});

test("each variant shows the screens it should", async ({ page }) => {
  await open(page, "nomaster");
  await expect(page.getByTestId("card-4")).toHaveCount(0);

  await open(page, "pocas");
  await expect(page.getByTestId("card-5")).toHaveCount(0);
  await expect(page.getByTestId("card-2")).toContainText("pero aquí van tus momentos");

  await open(page, "mitad");
  await expect(page.getByTestId("card-2")).toContainText("Desde que llegaste en junio");
  await expect(page.getByTestId("card-5")).toContainText("Ene – may · aún no habías llegado");

  await open(page, "base");
  await expect(page.getByTestId("card-nac")).toContainText("El cronista de");
  await expect(page.getByTestId("card-4")).toContainText("partidas dirigidas de Noches de Ébano");
});

for (const variant of ["base", "mitad"]) {
  test(`the ${variant} screens have no serious or critical accessibility violations`, async ({ page }) => {
    await open(page, variant);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .exclude("nextjs-portal")
      .analyze();
    const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  });
}
