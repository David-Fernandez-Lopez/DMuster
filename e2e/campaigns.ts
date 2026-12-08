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
  // `getAttribute` does not need the link to be visible: a folded group on a phone still has it.
  const link = page.locator("main a").filter({ hasText: new RegExp(`^${name}$`) }).first();
  return (await link.getAttribute("href"))!;
}
