
import { mkdir, readdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import type { Browser } from "playwright-core";

import { env } from "@/lib/env";

import { staleImages } from "./imageKey";

/** The page's canvas, in CSS pixels. */
const CANVAS = { width: 405, height: 720 };
/** 405 × 8/3 = 1080 and 720 × 8/3 = 1920: the exported image, exactly. */
const SCALE = 8 / 3;
/** At most this many screens are photographed at once. */
const MAX_PARALLEL = 2;
/** The browser is closed after this long without work. */
const IDLE_MS = 2 * 60_000;
const NAV_TIMEOUT_MS = 15_000;

/** Where the images are kept: the container's temp dir, emptied by a deploy. */
export const IMAGE_CACHE_DIR = path.join(tmpdir(), "dmuster-cronica");

type RendererState = {
  browser: Promise<Browser> | null;
  idle: NodeJS.Timeout | null;
  running: number;
  queue: Array<() => void>;
  inFlight: Map<string, Promise<Buffer>>;
};

// One renderer per server process, kept across hot reloads in development.
const globalState = globalThis as unknown as { cronicaRenderer?: RendererState };
const state: RendererState = (globalState.cronicaRenderer ??= {
  browser: null,
  idle: null,
  running: 0,
  queue: [],
  inFlight: new Map(),
});

/**
 * The origin Chromium uses to reach this same app: `CRONICA_RENDER_ORIGIN`,
 * or the loopback on the port the server listens on. Never the request's Host.
 *
 * @returns {string} The origin, without a trailing slash.
 */
function renderOrigin(): string {
  return (env.CRONICA_RENDER_ORIGIN ?? `http://127.0.0.1:${process.env.PORT || 3000}`).replace(/\/$/, "");
}

/**
 * The shared headless browser, launched on first use. `playwright-core` is
 * imported lazily so the rest of the app never loads it.
 *
 * @returns {Promise<Browser>} The browser.
 */
function getBrowser(): Promise<Browser> {
  if (!state.browser) {
    state.browser = import("playwright-core")
      .then(({ chromium }) =>
        chromium.launch({
          // Inside the container the app runs unprivileged, where Chromium's own
          // sandbox cannot start; it only ever opens this app's own pages.
          chromiumSandbox: false,
          args: ["--disable-dev-shm-usage", "--font-render-hinting=none"],
        }),
      )
      .then((browser) => {
        browser.on("disconnected", () => {
          state.browser = null;
        });
        return browser;
      })
      .catch((error) => {
        state.browser = null;
        throw error;
      });
  }
  return state.browser;
}

/** Schedules the browser's closing once there is no work left. */
function scheduleIdleClose(): void {
  if (state.idle) clearTimeout(state.idle);
  state.idle = setTimeout(() => {
    if (state.running > 0 || !state.browser) return;
    const closing = state.browser;
    state.browser = null;
    closing.then((b) => b.close()).catch(() => undefined);
  }, IDLE_MS);
  state.idle.unref?.();
}

/**
 * Runs a task when one of the `MAX_PARALLEL` slots is free.
 *
 * @param {() => Promise<T>} task - The work.
 * @returns {Promise<T>} Its result.
 */
async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  // A finished task hands its slot straight to the next one in the queue.
  if (state.running >= MAX_PARALLEL) await new Promise<void>((resolve) => state.queue.push(resolve));
  else state.running += 1;
  if (state.idle) clearTimeout(state.idle);
  try {
    return await task();
  } finally {
    const next = state.queue.shift();
    if (next) next();
    else state.running -= 1;
    if (state.running === 0) scheduleIdleClose();
  }
}

/**
 * Photographs one screen of the export page (`/cronica/2026/imagen`) as a
 * 1080 × 1920 PNG: a 405 × 720 viewport at 8/3, reduced motion, signed in as
 * the requester (their session cookie, which also sets the language). Waits
 * for the fonts, the images and the textures before shooting.
 *
 * @param {string} query - The export page's query (`p=3`, `p=resumen&demo=base`).
 * @param {string} cookie - The requester's `Cookie` header, already filtered.
 * @returns {Promise<Buffer>} The PNG.
 * @throws {Error} If the page cannot be opened or does not answer 200.
 */
async function shoot(query: string, cookie: string): Promise<Buffer> {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: CANVAS,
    deviceScaleFactor: SCALE,
    reducedMotion: "reduce",
    extraHTTPHeaders: cookie ? { cookie } : {},
  });
  try {
    const page = await context.newPage();
    const response = await page.goto(`${renderOrigin()}/cronica/2026/imagen?${query}`, {
      waitUntil: "load",
      timeout: NAV_TIMEOUT_MS,
    });
    if (!response || response.status() !== 200) {
      throw new Error(`export page answered ${response?.status() ?? "nothing"}`);
    }
    // The development overlay's badge must not end up in the picture.
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForSelector("[data-export-ready]", { timeout: NAV_TIMEOUT_MS });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.decode().catch(() => undefined)));
    });
    return await page.screenshot({ type: "png", clip: { x: 0, y: 0, ...CANVAS } });
  } finally {
    await context.close().catch(() => undefined);
  }
}

/**
 * The image of one screen, from the disk cache or freshly rendered. Equal
 * requests in flight share one rendering; a new version of an image removes
 * the older ones of the same owner, screen and language.
 *
 * @param {{ prefix: string; name: string }} file - From `imageFileName`.
 * @param {string} query - The export page's query.
 * @param {string} cookie - The requester's session cookie header.
 * @returns {Promise<{ png: Buffer; cached: boolean }>} The PNG and whether it came from the cache.
 * @throws {Error} If rendering fails.
 */
export async function cronicaImage(
  file: { prefix: string; name: string },
  query: string,
  cookie: string,
): Promise<{ png: Buffer; cached: boolean }> {
  const target = path.join(IMAGE_CACHE_DIR, file.name);
  try {
    return { png: await readFile(target), cached: true };
  } catch {
    // Not cached yet.
  }

  let job = state.inFlight.get(file.name);
  if (!job) {
    job = withSlot(() => shoot(query, cookie))
      .then(async (png) => {
        await mkdir(IMAGE_CACHE_DIR, { recursive: true });
        // Write then rename, so a reader never sees half a file.
        const partial = `${target}.${process.pid}.tmp`;
        await writeFile(partial, png);
        await rename(partial, target);
        const stale = staleImages(await readdir(IMAGE_CACHE_DIR), file.prefix, file.name);
        await Promise.all(stale.map((f) => unlink(path.join(IMAGE_CACHE_DIR, f)).catch(() => undefined)));
        return png;
      })
      .finally(() => state.inFlight.delete(file.name));
    state.inFlight.set(file.name, job);
  }
  return { png: await job, cached: false };
}
