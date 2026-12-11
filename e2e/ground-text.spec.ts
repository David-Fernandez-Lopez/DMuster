import { test, expect, type Page } from "@playwright/test";

import { campaignPath } from "./campaigns";
import { storageStatePath } from "./env";
import { APP_ROUTES, CAMPAIGN_TABS, EXTRA_APP_ROUTES } from "./routes";

// RW-35 · text straight on the page ground (no card, pill or wood under it) must never be `ink-muted` or `brand`: in Pergamino the
// ground is stained and those two do not hold their contrast there (sistema-visual.md: only a big title goes straight on it, in
// `ground-ink`). Checked in the default palette and in each colour-blind mode.
const MODES = [null, "protan", "deutan", "tritan", "all"] as const;

/**
 * The visible text that sits on the bare ground and is written in `ink-muted` or `brand`.
 *
 * @param {Page} page - A loaded app page.
 * @returns {Promise<string[]>} One line per offending element.
 */
async function groundTextOffenders(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const colourOf = (token: string) => {
      const probe = document.createElement("span");
      probe.style.color = `var(${token})`;
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const forbidden = new Map([
      [colourOf("--color-ink-muted"), "ink-muted"],
      [colourOf("--color-brand"), "brand"],
    ]);
    /** True when something opaque enough to count as a surface is painted on the element. */
    const painted = (el: Element) => {
      const style = getComputedStyle(el);
      if (style.backgroundImage !== "none") return true;
      const m = /rgba?\(([^)]*)\)/.exec(style.backgroundColor);
      if (!m) return false;
      const parts = m[1].split(/[ ,/]+/).filter(Boolean);
      return parts.length < 4 || Number(parts[3]) > 0.2;
    };
    const offenders = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.trim()) continue;
      const el = node.parentElement;
      if (!el || el.closest("nextjs-portal, script, style, [aria-hidden='true']")) continue;
      if (!el.checkVisibility()) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const name = forbidden.get(getComputedStyle(el).color);
      if (!name) continue;
      let onGround = true;
      for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
        if (painted(up)) {
          onGround = false;
          break;
        }
      }
      if (onGround) offenders.add(`${name}: «${node.textContent.trim().slice(0, 40)}» in <${el.tagName.toLowerCase()} class="${el.className}">`);
    }
    return [...offenders];
  });
}

test.describe("text on the stained ground", () => {
  test.use({ storageState: storageStatePath("paola"), colorScheme: "light" });
  test.setTimeout(600_000); // pages compile on first visit in the dev server

  test("the check itself sees ink-muted and brand text on the ground, and not on a card", async ({ page }) => {
    await page.goto("/profile");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => {
      const bare = document.createElement("p");
      bare.textContent = "bare muted";
      bare.style.color = "var(--color-ink-muted)";
      const bareBrand = document.createElement("p");
      bareBrand.textContent = "bare brand";
      bareBrand.style.color = "var(--color-brand)";
      const card = document.createElement("div");
      card.style.background = "var(--color-bg-elevated)";
      card.innerHTML = '<p style="color:var(--color-ink-muted)">on a card</p>';
      document.querySelector("main")!.append(bare, bareBrand, card);
    });
    const found = await groundTextOffenders(page);
    expect(found.filter((line) => line.includes("bare muted"))).toHaveLength(1);
    expect(found.filter((line) => line.includes("bare brand"))).toHaveLength(1);
    expect(found.filter((line) => line.includes("on a card"))).toHaveLength(0);
  });

  test("is never ink-muted or brand, in any palette", async ({ page }) => {
    const base = await campaignPath(page, "Academia");
    const routes = [
      ...APP_ROUTES,
      ...EXTRA_APP_ROUTES,
      ...CAMPAIGN_TABS.map((tab) => `${base}${tab}`),
      `/statistics/campaigns/${base.split("/").pop()}`,
    ];
    const found: string[] = [];
    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      for (const mode of MODES) {
        await page.evaluate((value) => {
          if (value) document.documentElement.setAttribute("data-color-vision", value);
          else document.documentElement.removeAttribute("data-color-vision");
        }, mode);
        for (const line of await groundTextOffenders(page)) found.push(`${route} [${mode ?? "default"}] ${line}`);
      }
    }
    expect(found).toEqual([]);
  });
});

test.describe("text on the stained ground, as a player", () => {
  test.use({ storageState: storageStatePath("ana"), colorScheme: "light" });
  test.setTimeout(300_000);

  test("holds on the calendar and the sessions", async ({ page }) => {
    const found: string[] = [];
    for (const route of ["/", "/sessions", "/availability"]) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      for (const line of await groundTextOffenders(page)) found.push(`${route} ${line}`);
    }
    expect(found).toEqual([]);
  });
});
