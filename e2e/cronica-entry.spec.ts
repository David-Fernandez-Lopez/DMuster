import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

import { E2E_BASE_URL, E2E_PASSWORD, E2E_USERS, storageStatePath } from "./env";
import { signIn } from "./signIn";

// CR-09: the Crónica's entry point. The suite runs with the chronicle open and
// in its entry period (see E2E_SERVER_ENV); the dates themselves are unit-tested.

// The dev server compiles each route on first visit: allow for it.
test.slow();
const slow = expect.configure({ timeout: 30_000 });

const banner = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Crónica 2026" });

test.describe("as Paola", () => {
  test.use({ storageState: storageStatePath("paola") });

  test("sees the banner on the home and in the statistics, and the link beside the title", async ({ page }) => {
    await page.goto("/");
    await slow(banner(page)).toBeVisible();
    await slow(banner(page).getByText("Tu crónica del año ya está escrita")).toBeVisible();

    await page.goto("/statistics");
    await slow(banner(page)).toBeVisible();
    await slow(page.getByRole("link", { name: "Crónica 2026" })).toBeVisible();
  });

  test("Abrir mi crónica opens the chronicle", async ({ page }) => {
    await page.goto("/");
    await banner(page).getByRole("link", { name: "Abrir mi crónica" }).click();
    await slow(page).toHaveURL(/\/cronica\/2026/);
    await slow(page.getByTestId("cronica-viewer")).toBeVisible();
  });

  test("targets measure at least 44 px and there are no serious accessibility violations", async ({ page }) => {
    await page.goto("/statistics");
    for (const target of [
      banner(page).getByRole("link", { name: "Abrir mi crónica" }),
      banner(page).getByRole("button", { name: "Ocultar el aviso de la crónica" }),
      page.getByRole("link", { name: "Crónica 2026" }),
    ]) {
      await slow(target).toBeVisible();
      // Polled: the page may still be settling after hydration in the dev server.
      for (const side of ["width", "height"] as const) {
        await expect.poll(async () => (await target.boundingBox())?.[side] ?? 0, { timeout: 30_000 }).toBeGreaterThanOrEqual(44);
      }
    }
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .include('section[aria-label="Crónica 2026"]')
      .analyze();
    const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  });
});

test.describe("closing the banner", () => {
  test.use({ storageState: storageStatePath("ana") });

  test("hides it for good, on another device too, and the statistics link stays", async ({ page, browser }) => {
    test.setTimeout(180_000); // pages compile on first visit in the dev server
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Ocultar el aviso de la crónica" }).click();
    await slow(banner(page)).toHaveCount(0);

    // Saved on the account, not in this browser: a fresh login elsewhere does not see it.
    const other = await browser.newContext({ baseURL: E2E_BASE_URL, locale: "es-ES", storageState: { cookies: [], origins: [] } });
    const elsewhere = await other.newPage();
    await signIn(elsewhere, E2E_USERS.ana.email, E2E_PASSWORD);
    await elsewhere.goto("/");
    await slow(elsewhere.getByRole("heading", { level: 1 })).toBeVisible();
    await slow(banner(elsewhere)).toHaveCount(0);
    await elsewhere.goto("/statistics");
    await slow(banner(elsewhere)).toHaveCount(0);
    await slow(elsewhere.getByRole("link", { name: "Crónica 2026" })).toBeVisible();
    await other.close();
  });
});
