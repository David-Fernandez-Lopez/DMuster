import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-24 · «Mis campañas»: cards that open the campaign, the next game on them, and the archived ones folded. In the seed
// Paola runs Academia (confirmed ahead) and Vampiro.
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: storageStatePath("paola") });

const card = (page: Page, name: string) =>
  page.locator("main li[data-campaign]").filter({ has: page.getByRole("link", { name, exact: true }) });

async function open(page: Page, width = 390): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/campaigns");
  await expect(card(page, "Academia")).toBeVisible({ timeout: 90_000 });
}

test("every card has the same shape and says when it plays next", async ({ page }) => {
  await open(page);
  await expect(card(page, "Academia")).toContainText("Pathfinder 2e Remaster · 4 jugadores");
  await expect(card(page, "Academia")).toContainText("17:00");
  await expect(card(page, "Vampiro")).toContainText("Sin fecha");
  await expect(page.locator("main")).not.toContainText("Una escuela de magia"); // no description on the card
  await expect(page.locator("main li[data-campaign] a")).toHaveCount(await page.locator("main li[data-campaign]").count());
  await expect(page.getByRole("link", { name: "Nueva campaña" })).toBeVisible();
});

test("the whole card opens the campaign, and the ⋯ does not", async ({ page }) => {
  await open(page);
  await card(page, "Academia").getByRole("button", { name: "Más acciones de Academia" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Críticos y pifias", "Jugadores", "Ajustes", "Eliminar campaña"]);
  await expect(page).toHaveURL(/\/campaigns$/);
  await page.keyboard.press("Escape");
  // Press a bare spot of the card, away from the name.
  const box = (await card(page, "Academia").boundingBox())!;
  await page.mouse.click(box.x + box.width - 20, box.y + box.height - 8);
  await expect(page).toHaveURL(/\/campaigns\/[^/]+$/, { timeout: 90_000 });
});

test("archived campaigns are folded at the end, with their stamp", async ({ page }) => {
  await open(page);
  const href = await card(page, "Vampiro").getByRole("link").getAttribute("href");
  const url = `/api${href}/archive`;
  expect((await page.request.post(url)).ok()).toBe(true);
  try {
    await page.reload();
    const toggle = page.getByRole("button", { name: "Archivadas (1)" });
    await expect(toggle).toBeVisible({ timeout: 90_000 });
    await expect(card(page, "Vampiro")).toHaveCount(0);
    await expect(async () => {
      await toggle.click();
      await expect(card(page, "Vampiro")).toContainText("Archivada", { timeout: 2000 });
    }).toPass();
    await expect(card(page, "Vampiro").getByRole("button")).toHaveCount(0);
    await page.screenshot({ path: "artifacts/shots/rw24/archived-390.png", fullPage: true });
    await page.getByRole("button", { name: "Plegar" }).click();
    await expect(card(page, "Vampiro")).toHaveCount(0);
  } finally {
    await page.request.delete(url);
  }
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: the cards fit in their columns and pass axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const [width, columns] of [[320, 1], [390, 1], [1100, 2], [1440, 3]]) {
      await open(page, width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      const tracks = await page.locator("main ul").first().evaluate((ul) => getComputedStyle(ul).gridTemplateColumns.split(" ").length);
      expect(tracks, `${width}px`).toBe(columns);
      await page.screenshot({ path: `artifacts/shots/rw24/campaigns-${width}-${colorScheme}.png` });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include("main").analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${width} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
  });
}
