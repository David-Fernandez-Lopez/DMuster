/*
 * Screenshots of one route for a PR: `npm run shots -- <route> [--as paola|ana]`.
 *
 * Takes 7 full-page captures into artifacts/shots/<route-slug>/:
 *   - 390 and 1280 px wide, each in Bosque (data-theme dark) and Pergamino (light);
 *   - 390 px Bosque under a protanopia, deuteranopia and tritanopia simulation
 *     (Machado 2009, the same matrices the palette tests use, applied to <html>
 *     as an SVG feColorMatrix in linear RGB).
 *
 * Runs against the e2e stack: it starts the throwaway database
 * (scripts/e2e-db.sh) and the dev server on port 3100 if they are not already
 * up, and stops whatever it started. Signs in as Paola (DM) unless --as says
 * otherwise; `--as none` captures signed out (for /login).
 *
 * RW-35 adds three flags:
 *   - `--all` captures every route of the app (the main screens, the extras, Academia's tabs and its statistics sheet, and the
 *     signed-out ones) into artifacts/shots/rw35/<route-slug>/ instead of one route; no route argument is needed.
 *   - `--modes` adds four 390 px captures in Pergamino with `data-color-vision` set to protan, deutan, tritan and all, each
 *     under its own simulation (`all` has none).
 *   - `--scrolled` adds a viewport capture of the page scrolled by 300 px, at 390 and 1280 in both themes, which is where the
 *     fade under the navigation bar shows.
 */
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";

import { chromium, type Browser, type BrowserContext } from "@playwright/test";

import { E2E_BASE_URL, E2E_PASSWORD, E2E_PORT, E2E_SERVER_ENV, E2E_USERS, type E2eUser } from "../e2e/env";
import { signIn } from "../e2e/signIn";
import { MACHADO } from "../src/lib/colorScience";
import { THEME_COOKIE } from "../src/lib/theme";

const WIDTHS = [390, 1280] as const;
const THEMES = [
  { theme: "dark", label: "bosque" },
  { theme: "light", label: "pergamino" },
] as const;
const SIMULATIONS = [
  { vision: "protanopia", label: "protan" },
  { vision: "deuteranopia", label: "deutan" },
  { vision: "tritanopia", label: "tritan" },
] as const;

/** What the command line asked for. */
interface Args {
  routes: string[] | "all";
  user: E2eUser | null;
  modes: boolean;
  scrolled: boolean;
}

/**
 * Parses `<route> [--as paola|ana|none] [--all] [--modes] [--scrolled]` from the command line.
 *
 * @param {string[]} args - process.argv without node and the script.
 * @returns {Args} Routes to capture, who signs in and the extra captures.
 * @throws {Error} On a missing route or an unknown user.
 */
function parseArgs(args: string[]): Args {
  const all = args.includes("--all");
  const route = args.find((a) => a.startsWith("/"));
  if (!route && !all) throw new Error("Usage: npm run shots -- <route> [--as paola|ana|none] [--all] [--modes] [--scrolled]");
  const asIndex = args.indexOf("--as");
  const who = asIndex >= 0 ? args[asIndex + 1] : "paola";
  if (who !== "none" && !(who in E2E_USERS)) throw new Error(`Unknown user "${who}" (paola, ana or none).`);
  return {
    routes: all ? "all" : [route!],
    user: who === "none" ? null : (who as E2eUser),
    modes: args.includes("--modes"),
    scrolled: args.includes("--scrolled"),
  };
}

/**
 * Reports whether the e2e dev server already answers.
 *
 * @returns {Promise<boolean>} True when /login responds.
 */
async function serverIsUp(): Promise<boolean> {
  try {
    const response = await fetch(`${E2E_BASE_URL}/login`);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Makes sure the e2e database and dev server are running, starting what is missing.
 *
 * @returns {Promise<ChildProcess | null>} The server this script started, to stop at the end.
 * @throws {Error} When the server does not come up within three minutes.
 */
async function ensureStack(): Promise<ChildProcess | null> {
  if (await serverIsUp()) return null;

  const running = execFileSync("docker", ["ps", "--format", "{{.Names}}"]).toString();
  if (!running.split("\n").includes("dmuster-e2e-db")) {
    execFileSync("bash", ["scripts/e2e-db.sh", "up"], { stdio: "inherit" });
  }

  console.log(`[SHOTS] Starting the dev server on port ${E2E_PORT}...`);
  const server = spawn("npx", ["next", "dev", "--port", String(E2E_PORT)], {
    env: { ...process.env, ...E2E_SERVER_ENV },
    stdio: "ignore",
    detached: true,
  });
  for (let i = 0; i < 90; i += 1) {
    if (await serverIsUp()) return server;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  process.kill(-server.pid!, "SIGTERM");
  throw new Error("The dev server did not come up.");
}

/**
 * Builds the SVG filter markup that simulates one colour vision deficiency.
 *
 * @param {keyof typeof MACHADO} vision - Deficiency to simulate.
 * @returns {string} An invisible <svg> holding filter #cvd-sim.
 */
function cvdFilter(vision: keyof typeof MACHADO): string {
  const rows = MACHADO[vision].map((row) => `${row.join(" ")} 0 0`).join("  ");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">` +
    `<filter id="cvd-sim" color-interpolation-filters="linearRGB">` +
    `<feColorMatrix type="matrix" values="${rows}  0 0 0 1 0"/></filter></svg>`
  );
}

/**
 * Opens a context of the given width and theme, carrying the signed-in session.
 *
 * @param {Browser} browser - Running browser.
 * @param {number} width - Viewport width in px.
 * @param {string} theme - "dark" or "light", written to the theme cookie.
 * @param {Awaited<ReturnType<BrowserContext["storageState"]>> | undefined} state - Signed-in state, if any.
 * @returns {Promise<BrowserContext>} The new context.
 */
async function openContext(
  browser: Browser,
  width: number,
  theme: string,
  state: Awaited<ReturnType<BrowserContext["storageState"]>> | undefined,
): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 800 },
    deviceScaleFactor: width < 600 ? 2 : 1,
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    storageState: state,
  });
  await context.addCookies([{ name: THEME_COOKIE, value: theme, url: E2E_BASE_URL }]);
  return context;
}

/** The colour-blind palettes the `--modes` captures show, with the simulation each one is seen through (`all` has none). */
const MODES = [
  { mode: "protan", vision: "protanopia" },
  { mode: "deutan", vision: "deuteranopia" },
  { mode: "tritan", vision: "tritanopia" },
  { mode: "all", vision: undefined },
] as const;

/** Screens the signed-in `--all` run visits besides Academia's own. */
const ALL_ROUTES = [
  "/",
  "/availability",
  "/sessions",
  "/campaigns",
  "/campaigns/new",
  "/holidays",
  "/profile",
  "/statistics/group",
  "/statistics/me",
  "/statistics/campaigns",
];

/** Screens that need no session. */
const PUBLIC_ROUTES = ["/login", "/forgot-password", "/invite/not-a-token"];

/**
 * Entry point: captures the 4 theme/width shots and the 3 simulations of each route, plus the RW-35 extras on request.
 *
 * @throws {Error} On bad arguments or when the stack cannot start.
 */
async function main(): Promise<void> {
  const { routes, user, modes, scrolled } = parseArgs(process.argv.slice(2));

  const server = await ensureStack();
  const browser = await chromium.launch();
  try {
    let state: Awaited<ReturnType<BrowserContext["storageState"]>> | undefined;
    if (user) {
      const context = await browser.newContext({ baseURL: E2E_BASE_URL });
      const page = await context.newPage();
      await signIn(page, E2E_USERS[user].email, E2E_PASSWORD);
      state = await context.storageState();
      await context.close();
    }

    const slugOf = (route: string) => (route === "/" ? "home" : route.replace(/^\//, "").replace(/[^a-zA-Z0-9]+/g, "-"));

    /** Opens a page of the route in a fresh context and settles it. */
    const open = async (route: string, width: number, theme: string, signedIn: boolean, vision?: keyof typeof MACHADO, mode?: string) => {
      const context = await openContext(browser, width, theme, signedIn ? state : undefined);
      const page = await context.newPage();
      await page.goto(`${E2E_BASE_URL}${route}`, { waitUntil: "networkidle" });
      if (mode) await page.evaluate((value) => document.documentElement.setAttribute("data-color-vision", value), mode);
      if (vision) {
        await page.evaluate((markup) => {
          document.body.insertAdjacentHTML("beforeend", markup);
          document.documentElement.style.filter = "url(#cvd-sim)";
        }, cvdFilter(vision));
      }
      // Hides the Next.js dev indicator, which is not app UI.
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      // Lets fonts and the theme settle before capturing.
      await page.evaluate(() => document.fonts.ready);
      return { context, page };
    };

    const capture = async (
      outDir: string,
      route: string,
      signedIn: boolean,
      width: number,
      theme: string,
      file: string,
      options: { vision?: keyof typeof MACHADO; mode?: string; scrollBy?: number } = {},
    ) => {
      const { context, page } = await open(route, width, theme, signedIn, options.vision, options.mode);
      if (options.scrollBy) {
        // The viewport as it is: scrolled, to show what the fade under the bar does with the content.
        await page.evaluate((y) => window.scrollTo(0, y), options.scrollBy);
        await page.waitForTimeout(300);
      } else {
        // Grows the viewport to the whole page instead of `fullPage`, which would
        // leave the fixed background only one viewport tall.
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.setViewportSize({ width, height });
      }
      await page.screenshot({ path: path.join(outDir, file) });
      await context.close();
      console.log(`[SHOTS] ${path.join(outDir, file)}`);
    };

    /** Every capture of one route. */
    const captureRoute = async (outDir: string, route: string, signedIn: boolean) => {
      mkdirSync(outDir, { recursive: true });
      for (const width of WIDTHS) {
        for (const { theme, label } of THEMES) {
          await capture(outDir, route, signedIn, width, theme, `${width}-${label}.png`);
        }
      }
      for (const { vision, label } of SIMULATIONS) {
        await capture(outDir, route, signedIn, 390, "dark", `390-bosque-${label}.png`, { vision });
      }
      if (modes) {
        for (const { mode, vision } of MODES) {
          await capture(outDir, route, signedIn, 390, "light", `390-pergamino-modo-${mode}.png`, { mode, vision });
        }
      }
      if (scrolled && signedIn) {
        for (const width of WIDTHS) {
          for (const { theme, label } of THEMES) {
            await capture(outDir, route, signedIn, width, theme, `${width}-${label}-scrolled.png`, { scrollBy: 300 });
          }
        }
      }
    };

    if (routes === "all") {
      if (!user) throw new Error("--all needs a signed-in user (the default, paola).");
      const base = path.join("artifacts", "shots", "rw35");
      // Academia's address, read from its card in «Mis campañas».
      const { context, page } = await open("/campaigns", 1280, "dark", true);
      const href = await page.locator("main a").filter({ hasText: /^Academia$/ }).first().getAttribute("href");
      await context.close();
      if (!href) throw new Error("Academia is not in «Mis campañas»: is the e2e database seeded?");
      const academia = [href, `${href}/players`, `${href}/rolls`, `${href}/settings`, `/statistics/campaigns/${href.split("/").pop()}`];
      for (const route of [...ALL_ROUTES, ...academia]) await captureRoute(path.join(base, slugOf(route)), route, true);
      for (const route of PUBLIC_ROUTES) await captureRoute(path.join(base, slugOf(route)), route, false);
    } else {
      const route = routes[0];
      await captureRoute(path.join("artifacts", "shots", slugOf(route)), route, user !== null);
    }
  } finally {
    await browser.close();
    if (server?.pid) process.kill(-server.pid, "SIGTERM");
  }
}

main().catch((error) => {
  console.error("[SHOTS] Failed:", error);
  process.exitCode = 1;
});
