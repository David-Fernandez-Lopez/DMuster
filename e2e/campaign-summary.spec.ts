import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-16 · the campaign's Resumen tab: the next session or the viable days, one main action at most, and who sees what.
test.setTimeout(240_000); // pages compile on first visit in the dev server

/**
 * Opens a campaign's summary from the list.
 *
 * @param {Page} page - Signed-in page, wide enough for both columns of the list.
 * @param {string} name - The campaign's name.
 * @returns {Promise<string>} `/campaigns/<id>`.
 */
async function openSummary(page: Page, name: string): Promise<string> {
  await page.goto("/campaigns");
  await page.locator("main").getByRole("link", { name, exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 90_000 });
  return new URL(page.url()).pathname;
}

const primaries = (page: Page) => page.locator("main .dm-btn-primary");
const next = (page: Page) => page.locator("main section").filter({ has: page.getByRole("heading", { name: "Próxima partida" }) });

test.describe("a DM with no date", () => {
  test.use({ storageState: storageStatePath("paola"), viewport: { width: 1280, height: 900 } });

  test("sees the viable days, «Ver días viables» as the one action, the table and the statistics link", async ({ page }) => {
    const base = await openSummary(page, "Vampiro");
    await expect(next(page)).toContainText("Sin fecha todavía");
    await expect(next(page)).toContainText(/día(s)? viable|No hay ningún día viable/);
    await expect(primaries(page)).toHaveCount(1);
    await expect(primaries(page)).toHaveText("Ver días viables");
    await expect(primaries(page)).toHaveAttribute("href", /\/\?month=\d{4}-\d{2}/);

    await expect(page.getByRole("heading", { name: "En la mesa" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Gestionar" })).toHaveAttribute("href", `${base}/players`);
    await expect(page.getByRole("link", { name: "Ver estadísticas" })).toHaveAttribute("href", /\/statistics\/campaigns\//);
    await expect(page.getByRole("region", { name: "Tu personaje" })).toHaveCount(0); // DMs have none

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("heading", { name: "En la mesa" })).toBeHidden(); // the phone has the Jugadores tab
  });

  for (const colorScheme of ["dark", "light"] as const) {
    test(`${colorScheme}: the summary passes axe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await openSummary(page, "Academia");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("nextjs-portal")
        .include("main")
        .analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
    });
  }
});

test.describe("a player and the next session", () => {
  test.use({ storageState: storageStatePath("ana"), viewport: { width: 1280, height: 900 } });

  test("«Apuntarme» is the one action while they can join, and can be undone", async ({ page, browser }) => {
    const base = await openSummary(page, "Academia");
    // Ana starts signed up: nothing to do, just where she stands.
    await expect(next(page)).toContainText("Tienes tu sitio en esta partida.");
    await expect(next(page)).toContainText(/\d{2}:\d{2} – \d{2}:\d{2}/);
    await expect(primaries(page)).toHaveCount(0);
    const day = (await next(page).locator(".bg-brand p span").first().textContent())!;

    // The DM takes her off the list, and she says «Sí» for that day.
    const dm = await browser.newContext({ storageState: storageStatePath("paola") });
    const dmPage = await dm.newPage();
    await dmPage.goto("/sessions");
    const card = dmPage.getByRole("listitem").filter({ hasText: "Academia" }).first();
    await card.getByRole("button", { name: "Ver quién falta" }).click();
    await dmPage.getByRole("dialog").getByRole("button", { name: "Quitar Ana" }).click();
    await expect(dmPage.getByRole("status").filter({ hasText: "quitado" })).toBeVisible({ timeout: 60_000 });
    await dm.close();

    await page.goto("/availability");
    await page.getByRole("button", { name: "Todas", exact: true }).click();
    const dayOfMonth = /\d+/.exec(day)![0].padStart(2, "0");
    const answer = page.locator(`main li[data-day$="-${dayOfMonth}"]`).first().getByRole("button", { name: "Sí", exact: true });
    if ((await answer.getAttribute("aria-pressed")) !== "true") await answer.click();
    await expect(answer).toHaveAttribute("aria-pressed", "true");

    await page.goto(base);
    await expect(primaries(page)).toHaveCount(1);
    await expect(primaries(page)).toHaveText("Apuntarme");
    await primaries(page).click();
    await expect(next(page)).toContainText("Tienes tu sitio", { timeout: 60_000 });
    await expect(primaries(page)).toHaveCount(0);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(primaries(page)).toHaveText("Apuntarme", { timeout: 60_000 });
    await primaries(page).click(); // leave her in, as the seed had it
    await expect(next(page)).toContainText("Tienes tu sitio", { timeout: 60_000 });
  });
});
