import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-17 · the players tab: attendance and minimum in one place, the ⋯ menu and «Invitar a la mesa». Works on Vampiro
// (Paola DM; Ana, Sergio and David play) and leaves it as it found it.
test.setTimeout(240_000); // pages compile on first visit in the dev server
test.describe.configure({ mode: "serial" });

/**
 * Opens Vampiro's players tab.
 *
 * @param {Page} page - Signed-in page.
 * @returns {Promise<void>}
 */
async function openPlayers(page: Page): Promise<void> {
  await page.goto("/campaigns");
  const href = await page.locator("main").getByRole("link", { name: "Vampiro", exact: true }).first().getAttribute("href");
  await page.goto(`${href}/players`);
  await expect(page.getByRole("heading", { name: /^En la mesa/ })).toBeVisible({ timeout: 90_000 });
}

const next = (page: Page) => page.locator("main section").filter({ has: page.getByRole("heading", { name: "Próxima partida" }) });
const select = (page: Page, name: string) => page.getByRole("combobox", { name: `Asistencia de ${name}` });
/** Chooses a player's attendance and waits until it is saved and the page has caught up. */
async function choose(page: Page, name: string, label: string): Promise<void> {
  const answered = page.waitForResponse((r) => r.url().endsWith("/players") && r.request().method() === "PUT");
  await select(page, name).selectOption({ label });
  await answered;
  await expect(select(page, name)).toBeEnabled({ timeout: 60_000 });
}
const row = (page: Page, name: string) => page.locator("main li").filter({ hasText: name });

test.describe("as the DM", () => {
  test.use({ storageState: storageStatePath("paola"), viewport: { width: 1280, height: 900 } });

  test("the selector and the minimum change the summary and survive a reload", async ({ page }) => {
    await openPlayers(page);
    await expect(next(page)).toContainText("Necesitas a 3 de 3 jugadores");
    await expect(page.locator("main .dm-btn-primary")).toHaveCount(1);
    await expect(page.locator("main .dm-btn-primary")).toHaveText("Invitar a la mesa");
    await expect(select(page, "Ana").locator("option")).toHaveCount(3);

    await choose(page, "Ana", "Siempre opcional");
    await expect(next(page)).toContainText("Necesitas a 2 de 3 jugadores", { timeout: 60_000 });
    await expect(select(page, "Ana").locator("option")).toHaveCount(4);
    await choose(page, "Ana", "Imprescindible esta vez");
    await expect(next(page)).toContainText("Necesitas a 3 de 3 jugadores", { timeout: 60_000 });
    await expect(next(page)).toContainText("Vigentes hasta");

    const more = next(page).getByRole("button", { name: "Aumentar: Mínimo de jugadores" });
    const savedMinimum = page.waitForResponse((r) => r.url().endsWith("/requirements") && r.ok());
    await more.click();
    await more.click();
    await expect(next(page)).toContainText("mínimo 2");
    await savedMinimum;
    await page.reload();
    await expect(next(page)).toContainText("mínimo 2");
    await expect(select(page, "Ana")).toHaveValue("REQUIRED_ONCE");

    await next(page).getByRole("button", { name: "Restablecer" }).click();
    await expect(select(page, "Ana")).toHaveValue("ALWAYS_OPTIONAL", { timeout: 60_000 });
    await choose(page, "Ana", "Imprescindible");
    await expect(select(page, "Ana").locator("option")).toHaveCount(3, { timeout: 60_000 });
  });

  test("the last required player cannot be made always optional", async ({ page }) => {
    await openPlayers(page);
    for (const name of ["Ana", "Sergio"]) {
      await choose(page, name, "Siempre opcional");
      await expect(select(page, name)).toHaveValue("ALWAYS_OPTIONAL", { timeout: 60_000 });
    }
    await choose(page, "David", "Siempre opcional");
    await expect(row(page, "David").getByRole("alert")).toHaveText("Al menos un jugador tiene que ser imprescindible.", {
      timeout: 60_000,
    });
    await expect(select(page, "David")).toHaveValue("REQUIRED");
    for (const name of ["Ana", "Sergio"]) {
      await choose(page, name, "Imprescindible");
      await expect(select(page, name)).toHaveValue("REQUIRED", { timeout: 60_000 });
    }
  });

  test("a member changes role after confirming, and a removed one is invited back", async ({ page }) => {
    await openPlayers(page);
    const act = async (item: string, confirm: string) => {
      await page.getByRole("button", { name: "Acciones sobre David" }).click();
      await page.getByRole("menuitem", { name: item }).click();
      await page.getByRole("dialog").getByRole("button", { name: confirm }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 60_000 });
    };

    await expect(page.getByRole("button", { name: "Acciones sobre Paola" })).toHaveCount(0); // not on your own row
    await act("Hacer máster", "Hacer máster");
    await expect(row(page, "David")).toContainText("Máster", { timeout: 60_000 });
    await expect(next(page)).toContainText("de 2 jugadores");
    await act("Hacer jugador", "Hacer jugador");
    await expect(next(page)).toContainText("de 3 jugadores", { timeout: 60_000 });

    await act("Quitar jugador", "Quitar jugador");
    await expect(row(page, "David")).toHaveCount(0, { timeout: 60_000 });
    await page.getByRole("button", { name: "Invitar a la mesa" }).click();
    await page.getByRole("button", { name: "David", exact: true }).click();
    await expect(row(page, "David")).toHaveCount(1, { timeout: 60_000 });
  });

  for (const colorScheme of ["dark", "light"] as const) {
    for (const width of [390, 1280]) {
      test(`${colorScheme}, ${width} px: the tab passes axe`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await openPlayers(page);
        await page.setViewportSize({ width, height: 900 });
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .exclude("nextjs-portal")
          .include("main")
          .analyze();
        const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
      });
    }
  }
});

test.describe("as a player", () => {
  test.use({ storageState: storageStatePath("ana"), viewport: { width: 1280, height: 900 } });

  test("reads who is needed and can change nothing", async ({ page }) => {
    await openPlayers(page);
    await expect(next(page)).toContainText("Necesitas a 3 de 3 jugadores");
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(next(page).getByRole("button")).toHaveCount(0);
    await expect(page.locator("main .dm-btn-primary")).toHaveCount(0);
  });
});
