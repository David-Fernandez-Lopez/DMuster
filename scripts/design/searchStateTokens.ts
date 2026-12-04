/*
 * Search for the v2 state tokens (RW-06): the `<state>-fill` colours and the
 * `crit` / `fumble` tokens (with their soft tints), for the default palette and for
 * each colour-blind palette, in both themes.
 *
 *   npx tsx scripts/design/searchStateTokens.ts
 *
 * It reads the state tokens already in src/app/globals.css (the `:root` block and one
 * block per `data-color-vision`), searches in OKLCH, and prints a CSS snippet per block.
 * Paste the result into globals.css; `colorVisionPalette.test.ts` is what holds the
 * values afterwards. Deterministic: the same stylesheet gives the same output.
 *
 *   - `-fill`: the state colour lightened (same hue and chroma, clipped to the gamut)
 *     until the dark `on-status` text on it reaches 5:1. In Bosque it is usually the
 *     state colour itself. In Pergamino the five fills are then nudged together (hue
 *     within ±24°, free lightness and chroma, text still ≥ 5:1) to stay as far apart as
 *     they can under the visions the palette covers, because lightening alone squeezes
 *     them together.
 *   - `crit` (gold) / `fumble` (crimson): the colour closest to the starting value that
 *     reads as text on its soft tint, on the card and on the page (≥ 4.5:1) and stays at
 *     least `MIN_DELTA` apart (OKLab) from `t` / `n` under all four visions, and from
 *     each other.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { contrastRatio, deltaE, toLinear, toOklab, VISIONS, type Vec3, type Vision } from "../../src/lib/colorScience";

type Theme = "light" | "dark";
type Palette = "normal" | "all" | "protan" | "deutan" | "tritan";
type Tokens = Record<string, Record<Theme, string>>;

const CSS = readFileSync(join(__dirname, "../../src/app/globals.css"), "utf8");
const ON_STATUS = "#12201a";
const FILL_TARGET = 5;
const MIN_DELTA = 0.06; // the test asks 0.05; this leaves a margin
const STATES = ["s", "o", "t", "n", "b"] as const;

/** Starting values from docs/rework/sistema-visual.md (visión normal). */
const START = {
  crit: { light: "#7a5c0c", dark: "#e8c35a" },
  fumble: { light: "#9e2340", dark: "#ee7a8f" },
} as const;

/**
 * Reads the `--color-*: light-dark(a, b)` tokens of the rule starting with `selector`.
 *
 * @param {string} selector - The exact selector text.
 * @returns {Tokens} Light and dark value per token.
 */
function readBlock(selector: string): Tokens {
  const start = CSS.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in globals.css`);
  const body = CSS.slice(start, CSS.indexOf("\n}", start));
  const tokens: Tokens = {};
  for (const match of body.matchAll(/--color-([a-z-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi)) {
    tokens[match[1]] = { light: match[2], dark: match[3] };
  }
  return tokens;
}

/**
 * Linear sRGB → `#rrggbb`.
 *
 * @param {Vec3} rgb - Linear sRGB in 0..1.
 * @returns {string} The hex colour.
 */
function toHex(rgb: Vec3): string {
  const channel = (v: number) => {
    const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, s)) * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${rgb.map(channel).join("")}`;
}

/**
 * A colour as OKLCH.
 *
 * @param {string} hex - `#rrggbb`.
 * @returns {{ l: number; c: number; h: number }} Lightness, chroma and hue (degrees).
 */
function toOklch(hex: string): { l: number; c: number; h: number } {
  const [l, a, b] = toOklab(toLinear(hex));
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/**
 * OKLCH → `#rrggbb`, chroma reduced into the sRGB gamut.
 *
 * @param {number} l - Lightness.
 * @param {number} c - Chroma.
 * @param {number} h - Hue in degrees.
 * @returns {string} The hex colour.
 */
function fromOklch(l: number, c: number, h: number): string {
  return toHex(toLinear(`oklch(${l.toFixed(4)} ${c.toFixed(4)} ${(((h % 360) + 360) % 360).toFixed(2)})`));
}

/**
 * The smallest ΔE between two colours under every vision.
 *
 * @param {string} a - One colour.
 * @param {string} b - The other colour.
 * @returns {number} The smallest ΔE.
 */
function minDelta(a: string, b: string): number {
  return Math.min(...VISIONS.map((vision) => deltaE(a, b, vision)));
}

/**
 * The state colour lightened until the dark text on it reads at `FILL_TARGET`.
 *
 * @param {string} state - The state colour.
 * @returns {string} The fill.
 */
function fillOf(state: string): string {
  if (contrastRatio(ON_STATUS, state) >= FILL_TARGET) return state;
  const { l, c, h } = toOklch(state);
  for (let lightness = l; lightness <= 0.99; lightness += 0.002) {
    const candidate = fromOklch(lightness, c, h);
    if (contrastRatio(ON_STATUS, candidate) >= FILL_TARGET) return candidate;
  }
  throw new Error(`No fill reaches ${FILL_TARGET}:1 for ${state}`);
}

/** A tint of a hue to sit behind its text: pale in Pergamino, deep in Bosque. */
const softOf = (hex: string, theme: Theme): string => {
  const { h } = toOklch(hex);
  return theme === "light" ? fromOklch(0.93, 0.05, h) : fromOklch(0.27, 0.05, h);
};

/**
 * Angular distance between two hues, in degrees.
 *
 * @param {number} a - A hue.
 * @param {number} b - Another hue.
 * @returns {number} 0..180.
 */
const hueGap = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

/**
 * The colour nearest to `start` that meets every constraint of a crit/fumble token.
 *
 * @param {string} start - The starting colour.
 * @param {{ theme: Theme; page: string; card: string; apart: string[] }} rule - The surroundings and the colours to stay apart from.
 * @returns {{ color: string; soft: string; margin: number }} The token, its tint and its smallest ΔE.
 */
function nearest(
  start: string,
  { theme, page, card, apart }: { theme: Theme; page: string; card: string; apart: string[] },
): { color: string; soft: string; margin: number } {
  const from = toOklch(start);
  let best: { color: string; soft: string; margin: number; cost: number } | null = null;
  for (let dh = -60; dh <= 60; dh += 2) {
    for (let l = 0.3; l <= 0.97; l += 0.01) {
      for (let c = 0.05; c <= 0.2; c += 0.01) {
        const color = fromOklch(l, c, from.h + dh);
        const soft = softOf(color, theme);
        if (
          contrastRatio(color, soft) < 4.6 ||
          contrastRatio(color, card) < 4.6 ||
          contrastRatio(color, page) < 4.6
        ) {
          continue;
        }
        const margin = Math.min(...apart.map((other) => minDelta(color, other)));
        if (margin < MIN_DELTA) continue;
        // Cost: how far it moved from the starting colour (hue weighs most, to keep it gold / crimson).
        const cost = Math.abs(l - from.l) * 2 + Math.abs(c - from.c) * 2 + (hueGap(from.h + dh, from.h) / 360) * 4;
        if (!best || cost < best.cost) best = { color, soft, margin, cost };
      }
    }
  }
  if (!best) throw new Error(`No colour near ${start} keeps ${MIN_DELTA} ΔE from ${apart.join(", ")}`);
  return { color: best.color, soft: best.soft, margin: best.margin };
}

const PALETTES: Palette[] = ["normal", "all", "protan", "deutan", "tritan"];

/** The visions each palette must keep its colours apart under (as in colorVisionPalette.test.ts). */
const VISIONS_OF: Record<Palette, Vision[]> = {
  normal: ["normal"],
  all: ["normal", "protanopia", "deuteranopia", "tritanopia"],
  protan: ["normal", "protanopia"],
  deutan: ["normal", "deuteranopia"],
  tritan: ["normal", "tritanopia"],
};

/**
 * The smallest ΔE between any two of the colours, under the given visions.
 *
 * @param {string} candidate - The colour being placed.
 * @param {string[]} others - The colours it must stay apart from.
 * @param {Vision[]} visions - The visions to check.
 * @returns {number} The smallest ΔE.
 */
function spread(candidate: string, others: string[], visions: Vision[]): number {
  return Math.min(...others.flatMap((other) => visions.map((vision) => deltaE(candidate, other, vision))));
}

/** How far apart the five light fills should be, per palette (the normal palette keeps the spec's values). */
const FILL_TARGET_DELTA: Record<Palette, number> = { normal: 0, all: 0.07, protan: 0.09, deutan: 0.09, tritan: 0.09 };

/**
 * Nudges the five fills, one by one and a few rounds, until every one is at least `target`
 * apart from the others under the visions (or as far as it can get): the nearest colour to
 * its start that does it, within ±24° of its state's hue and with `on-status` at 5:1. A
 * fill that is already far enough stays where it is.
 *
 * @param {Record<string, string>} fills - Starting fills by state.
 * @param {Vision[]} visions - The visions to spread them under.
 * @param {number} target - The ΔE to reach.
 * @returns {Record<string, string>} The adjusted fills.
 */
function spreadFills(fills: Record<string, string>, visions: Vision[], target: number): Record<string, string> {
  const current = { ...fills };
  const home = Object.fromEntries(Object.entries(fills).map(([state, hex]) => [state, toOklch(hex)]));
  for (let round = 0; round < 6; round += 1) {
    for (const state of STATES) {
      const others = STATES.filter((other) => other !== state).map((other) => current[other]);
      if (spread(current[state], others, visions) >= target) continue;
      let best: { hex: string; score: number; cost: number } | null = null;
      for (let dh = -24; dh <= 24; dh += 4) {
        for (let l = 0.5; l <= 0.92; l += 0.01) {
          for (let c = 0.04; c <= 0.2; c += 0.01) {
            const hex = fromOklch(l, c, home[state].h + dh);
            if (contrastRatio(ON_STATUS, hex) < FILL_TARGET) continue;
            const score = spread(hex, others, visions);
            const cost = Math.abs(dh) / 24 + Math.abs(l - home[state].l) + Math.abs(c - home[state].c);
            const reaches = score >= target;
            const bestReaches = best !== null && best.score >= target;
            // Reaching the target beats not reaching it; among those that reach it, the nearest wins;
            // among those that do not, the widest gap wins.
            const better =
              best === null ||
              (reaches && !bestReaches) ||
              (reaches && bestReaches && cost < best.cost) ||
              (!reaches && !bestReaches && score > best.score);
            if (better) best = { hex, score, cost };
          }
        }
      }
      if (best) current[state] = best.hex;
    }
  }
  return current;
}

const base = readBlock(":root");
const common = readBlock(":root[data-color-vision]");

for (const palette of PALETTES) {
  const states: Tokens = {
    ...base,
    ...(palette === "normal" ? {} : { ...common, ...readBlock(`:root[data-color-vision="${palette}"]`) }),
  };
  const out: string[] = [];
  const report: string[] = [];

  const lightFills = spreadFills(
    Object.fromEntries(STATES.map((state) => [state, fillOf(states[state].light)])),
    VISIONS_OF[palette],
    FILL_TARGET_DELTA[palette],
  );
  for (const state of STATES) {
    out.push(`  --color-${state}-fill: light-dark(${lightFills[state]}, ${fillOf(states[state].dark)});`);
  }

  const picks: Record<"crit" | "fumble", Record<Theme, { color: string; soft: string; margin: number }>> = {
    crit: {} as never,
    fumble: {} as never,
  };
  for (const theme of ["light", "dark"] as const) {
    const surroundings = { theme, page: states.bg[theme], card: states["bg-elevated"][theme] };
    picks.crit[theme] = nearest(START.crit[theme], { ...surroundings, apart: [states.t[theme]] });
    picks.fumble[theme] = nearest(START.fumble[theme], {
      ...surroundings,
      apart: [states.n[theme], picks.crit[theme].color],
    });
  }
  for (const kind of ["crit", "fumble"] as const) {
    out.push(`  --color-${kind}: light-dark(${picks[kind].light.color}, ${picks[kind].dark.color});`);
    out.push(`  --color-${kind}-soft: light-dark(${picks[kind].light.soft}, ${picks[kind].dark.soft});`);
    report.push(
      `${kind}: ΔE margin light ${picks[kind].light.margin.toFixed(3)}, dark ${picks[kind].dark.margin.toFixed(3)}`,
    );
  }

  console.log(`\n/* ${palette} */`);
  console.log(out.join("\n"));
  console.log(`/* ${report.join(" · ")} */`);
}
