import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// CR-07: the viewer at /cronica/2026. `?demo=base` loads the prototype's Lucía
// (13 screens, development only); Ana's own chronicle comes from the seed.
test.use({
  storageState: storageStatePath("paola"),
  viewport: { width: 405, height: 720 },
  reducedMotion: "reduce",
});

const viewer = (page: Page) => page.getByTestId("cronica-viewer");
const progress = (page: Page) => page.getByRole("progressbar");

test("walks Lucía's 13 screens by touch and back with the keyboard", async ({ page }) => {
  await page.goto("/cronica/2026?demo=base&p=1");
  await expect(progress(page)).toHaveAttribute("aria-valuemax", "13");
  await expect(viewer(page)).toHaveAttribute("data-card", "1");

  const next = page.getByRole("button", { name: "Pantalla siguiente" });
  for (let i = 2; i <= 13; i += 1) {
    await next.click();
    await expect(progress(page)).toHaveAttribute("aria-valuenow", String(i));
  }
  await expect(viewer(page)).toHaveAttribute("data-card", "12");
  await expect(page.getByRole("button", { name: "Cerrar", exact: true })).toBeVisible();

  await page.keyboard.press("ArrowLeft");
  await expect(progress(page)).toHaveAttribute("aria-valuenow", "12");
  await page.keyboard.press("ArrowRight");
  await expect(progress(page)).toHaveAttribute("aria-valuenow", "13");
  await page.getByRole("button", { name: "Pantalla anterior" }).click();
  await expect(progress(page)).toHaveAttribute("aria-valuenow", "12");
});

test("opens the screen in ?p= and resumes the last one seen", async ({ page }) => {
  await page.goto("/cronica/2026?demo=base&p=5");
  await expect(viewer(page)).toHaveAttribute("data-card", "4");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/[?&]p=7/);

  await page.goto("/cronica/2026?demo=base");
  await expect(progress(page)).toHaveAttribute("aria-valuenow", "7");
});

test("Escape closes the chronicle", async ({ page }) => {
  await page.goto("/cronica/2026?demo=base&p=3");
  await expect(viewer(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).not.toHaveURL(/cronica/);
});

test("touch targets measure at least 44 px and there are no serious accessibility violations", async ({ page }) => {
  await page.goto("/cronica/2026?demo=base&p=1");
  for (const name of ["Cerrar la crónica", "Pantalla anterior", "Pantalla siguiente", "Siguiente →"]) {
    const box = await page.getByRole("button", { name, exact: true }).boundingBox();
    expect(box, name).not.toBeNull();
    expect(Math.min(box!.width, box!.height), name).toBeGreaterThanOrEqual(44);
  }

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
});

test.describe("as Ana", () => {
  test.use({ storageState: storageStatePath("ana") });

  test("opens her own chronicle from real data", async ({ page }) => {
    await page.goto("/cronica/2026?p=1");
    await expect(viewer(page)).toHaveAttribute("data-card", "1");
    await expect(viewer(page).getByRole("heading", { name: "Ana" })).toBeVisible();
  });
});
