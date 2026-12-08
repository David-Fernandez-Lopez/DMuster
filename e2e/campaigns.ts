import type { Page } from "@playwright/test";

/**
 * The address of a campaign's page, read from its card in «Mis campañas» (whatever the screen's width).
 *
 * @param {Page} page - Signed-in page.
 * @param {string} name - The campaign's name.
 * @returns {Promise<string>} `/campaigns/<id>`.
 */
export async function campaignPath(page: Page, name: string): Promise<string> {
  await page.goto("/campaigns");
  const link = page.locator("main a").filter({ hasText: new RegExp(`^${name}$`) }).first();
  return (await link.getAttribute("href"))!;
}
