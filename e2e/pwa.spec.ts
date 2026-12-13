import { test, expect } from "@playwright/test";

// RW-29 · the app is installable: manifest and icons reach a signed-out visitor, and Chromium finds no installability error.
test.setTimeout(180_000);
test.use({ storageState: { cookies: [], origins: [] } });

test("the manifest and its icons are served without signing in", async ({ page, request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);
  const manifest = await response.json();
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons) {
    expect((await request.get(icon.src)).status()).toBe(200);
  }

  await page.goto("/login");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", /apple-touch-icon\.png/);
  // The browser tab's icon: declaring `metadata.icons` hides the one Next adds for `app/icon.svg`, so it must be listed.
  const tabIcon = page.locator('link[rel="icon"][type="image/svg+xml"]');
  await expect(tabIcon).toHaveAttribute("href", /^\/icon\.svg/);
  expect((await request.get((await tabIcon.getAttribute("href"))!)).status()).toBe(200);
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute("content", /^#[0-9a-f]{6}$/i);
});

test("Chromium finds nothing in the way of installing it", async ({ page }) => {
  await page.goto("/login");
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  // A plain-http dev server is a secure context on localhost, so the list must be empty.
  expect(installabilityErrors.map((e) => e.errorId)).toEqual([]);
});
