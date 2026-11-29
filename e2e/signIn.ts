import type { Page } from "@playwright/test";

/**
 * Signs in through the real login form and waits for the redirect home.
 * Fields are found by their `name`, so the helper works in either language.
 *
 * @param {Page} page - Playwright page (any base URL).
 * @param {string} email - Account email.
 * @param {string} password - Account password.
 * @returns {Promise<void>}
 */
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname === "/", { timeout: 60_000 });
}
