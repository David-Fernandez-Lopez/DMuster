import { test, expect, type Page } from "@playwright/test";

import { type E2eUser, storageStatePath } from "./env";
import { APP_ROUTES, PUBLIC_ROUTES } from "./routes";

/**
 * Collects console errors and uncaught page errors while a page loads.
 * Dev-server noise (HMR, React DevTools hint) is not an app error.
 *
 * @param {Page} page - Page to listen on.
 * @returns {string[]} Live list of error messages.
 */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/\[HMR\]|webpack-hmr|Download the React DevTools/.test(text)) return;
    errors.push(text);
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

for (const user of ["paola", "ana"] as E2eUser[]) {
  test.describe(`as ${user}`, () => {
    test.use({ storageState: storageStatePath(user) });

    for (const route of APP_ROUTES) {
      test(`${route} loads without errors`, async ({ page }) => {
        const errors = collectErrors(page);
        const response = await page.goto(route);
        expect(response?.status(), `HTTP status of ${route}`).toBeLessThan(400);
        await expect(page.locator("main")).toBeVisible();
        expect(errors, `console errors on ${route}`).toEqual([]);
      });
    }
  });
}

test.describe("signed out", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route} loads without errors`, async ({ page }) => {
      const errors = collectErrors(page);
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(400);
      expect(errors).toEqual([]);
    });
  }

  test("a protected page sends you to the login", async ({ page }) => {
    await page.goto("/availability");
    await expect(page).toHaveURL(/\/login/);
  });
});
