import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// CR-08: each screen as a 1080 × 1920 image, and sharing it from the viewer.
// `?demo=` loads the prototype's sample players (development only).
test.use({
  storageState: storageStatePath("paola"),
  viewport: { width: 405, height: 720 },
  reducedMotion: "reduce",
});

/**
 * Width and height of a PNG, read from its IHDR chunk.
 *
 * @param {Buffer} png - The image.
 * @returns {{ width: number; height: number }}
 */
function pngSize(png: Buffer): { width: number; height: number } {
  expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

const viewer = (page: Page) => page.getByTestId("cronica-viewer");

test("serves a screen as a 1080 × 1920 PNG and caches it", async ({ request }) => {
  const url = "/api/cronica/2026/imagen?p=3&demo=base";
  const renderStarted = Date.now();
  const first = await request.get(url);
  const renderMs = Date.now() - renderStarted;
  expect(first.status()).toBe(200);
  expect(first.headers()["content-type"]).toBe("image/png");
  expect(pngSize(await first.body())).toEqual({ width: 1080, height: 1920 });

  const cachedStarted = Date.now();
  const again = await request.get(url);
  const cachedMs = Date.now() - cachedStarted;
  expect(again.headers()["x-cronica-cache"]).toBe("hit");
  // Served from the cache, with no browser: far quicker than rendering it (when the
  // first request was itself a cache hit from an earlier run, only the header counts).
  if (first.headers()["x-cronica-cache"] === "miss") expect(cachedMs).toBeLessThan(renderMs);
});

test("answers 404 for a screen that is not in the chronicle", async ({ request }) => {
  expect((await request.get("/api/cronica/2026/imagen?p=99&demo=base")).status()).toBe(404);
  expect((await request.get("/api/cronica/2026/imagen?p=resumen&demo=cero")).status()).toBe(404);
  expect((await request.get("/api/cronica/2026/imagen?p=x")).status()).toBe(404);
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("refuses the image", async ({ request }) => {
    expect((await request.get("/api/cronica/2026/imagen?p=1")).status()).toBe(401);
  });
});

test("the footer's Compartir downloads the screen where Web Share is missing", async ({ page }) => {
  await page.goto("/cronica/2026?demo=base&p=3");
  await expect(viewer(page)).toHaveAttribute("data-card", "2");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Compartir", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("cronica-2026-3.png");
});

test("Compartir mi crónica hands the summary to Web Share as a PNG file", async ({ page }) => {
  await page.addInitScript(() => {
    const shared: Array<{ name: string; type: string }> = [];
    (window as unknown as { shared: typeof shared }).shared = shared;
    navigator.canShare = () => true;
    navigator.share = async (data?: ShareData) => {
      for (const file of data?.files ?? []) shared.push({ name: file.name, type: file.type });
    };
  });
  await page.goto("/cronica/2026?demo=base&p=13");
  await page.getByRole("button", { name: "Compartir mi crónica" }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared: unknown[] }).shared))
    .toEqual([{ name: "cronica-2026-resumen.png", type: "image/png" }]);
});

test("Ver resumen opens the summary image and Escape gives the focus back", async ({ page }) => {
  await page.goto("/cronica/2026?demo=base&p=13");
  const open = page.getByRole("button", { name: "Ver resumen" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Resumen de tu crónica 2026" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("img")).toHaveJSProperty("naturalWidth", 1080);

  for (const name of ["Compartir", "Cerrar"]) {
    const box = await dialog.getByRole("button", { name, exact: true }).boundingBox();
    expect(Math.min(box!.width, box!.height), name).toBeGreaterThanOrEqual(44);
  }
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  // Escape closed the dialog, not the chronicle.
  await expect(page).toHaveURL(/cronica\/2026/);
});

test("someone with no games has no summary to see", async ({ page }) => {
  await page.goto("/cronica/2026?demo=cero&p=3");
  await expect(page.getByRole("button", { name: "Compartir mi crónica" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ver resumen" })).toHaveCount(0);
});

test("the share button measures at least 44 px", async ({ page }) => {
  await page.goto("/cronica/2026?demo=base&p=1");
  const box = await page.getByRole("button", { name: "Compartir", exact: true }).boundingBox();
  expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
});
