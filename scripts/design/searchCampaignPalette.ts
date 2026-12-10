/*
 * Search for the extra campaign colours (RW-36).
 *
 *   npx tsx scripts/design/searchCampaignPalette.ts
 *
 * Slots 0–11 are fixed (existing campaigns keep their colour), in the default table of
 * src/lib/campaignColor.ts and in each colour-blind table of src/app/globals.css. For sizes
 * 14, 16 and 18 it picks the extra colours greedily (each one as far as possible from every
 * colour already chosen, under the visions that table must serve) and then refines each new
 * colour a few times with the others held. A candidate must reach 3:1 against the card of its
 * theme (WCAG 1.4.11). It prints the smallest distance (OKLab ΔE) per table, theme, vision and
 * prefix size, and the new colours, and writes `artifacts/rw36/palette.json` for the sheet
 * (`campaignPaletteSheet.ts`). Deterministic: the same inputs give the same output.
 *
 *   - default table: distances under all four visions.
 *   - protan / deutan / tritan tables: the tuned vision and normal vision (the two floors
 *     campaignColorVision.test.ts asks for).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { PALETTE } from "../../src/lib/campaignColor";
import {
  contrastRatio,
  simulate,
  toLinear,
  toOklab,
  VISIONS,
  type Vec3,
  type Vision,
} from "../../src/lib/colorScience";

type Theme = "light" | "dark";
type Table = "default" | "protan" | "deutan" | "tritan";
type Pair = Record<Theme, string>;

const CSS = readFileSync(join(__dirname, "../../src/app/globals.css"), "utf8");
const BACKGROUND: Record<Theme, string> = { light: "#f8f3ea", dark: "#1c2c24" };
const SIZES = [14, 16, 18];
const FIXED = 12;
const PREFIXES = [6, 10, 12, 14, 16, 18];

/** Visions each table must keep apart. */
const SERVES: Record<Table, Vision[]> = {
  default: VISIONS,
  protan: ["protanopia", "normal"],
  deutan: ["deuteranopia", "normal"],
  tritan: ["tritanopia", "normal"],
};

/**
 * Reads the twelve fixed `--campaign-N` pairs of a colour-blind block.
 *
 * @param {string} mode - The `data-color-vision` value.
 * @returns {Pair[]} Light and dark colour of each slot.
 */
function readVisionTable(mode: string): Pair[] {
  const from = CSS.search(new RegExp(`:root\\[data-color-vision="${mode}"\\] \\{\\r?\\n  --campaign-0`));
  if (from < 0) throw new Error(`No campaign palette for ${mode}`);
  const body = CSS.slice(from, CSS.indexOf("}", from));
  const slots: Pair[] = [];
  for (const m of body.matchAll(/--campaign-(\d+):\s*light-dark\((oklch\([^)]*\)),\s*(oklch\([^)]*\))\)/g)) {
    slots[Number(m[1])] = { light: m[2], dark: m[3] };
  }
  return slots.slice(0, FIXED);
}

const FIXED_TABLE: Record<Table, Pair[]> = {
  default: PALETTE.slice(0, FIXED).map((e) => ({ light: e.light, dark: e.dark })),
  protan: readVisionTable("protan"),
  deutan: readVisionTable("deutan"),
  tritan: readVisionTable("tritan"),
};

/** A colour with its position as each vision sees it. */
interface Seen {
  css: string;
  lab: Partial<Record<Vision, Vec3>>;
}

/**
 * Pre-computes a colour's OKLab position under the given visions.
 *
 * @param {string} css - An `oklch()` colour.
 * @param {Vision[]} visions - The visions to simulate.
 * @returns {Seen} The colour and its positions.
 */
function see(css: string, visions: Vision[]): Seen {
  const lin = toLinear(css);
  const lab: Partial<Record<Vision, Vec3>> = {};
  for (const v of visions) lab[v] = toOklab(simulate(lin, v));
  return { css, lab };
}

/**
 * Smallest distance between two colours over the visions.
 *
 * @param {Seen} a - One colour.
 * @param {Seen} b - The other colour.
 * @param {Vision[]} visions - The visions to compare under.
 * @returns {number} The smallest ΔE.
 */
function gap(a: Seen, b: Seen, visions: Vision[]): number {
  let min = Infinity;
  for (const v of visions) {
    const x = a.lab[v]!;
    const y = b.lab[v]!;
    min = Math.min(min, Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]));
  }
  return min;
}

/**
 * Every candidate colour of a theme that reaches 3:1 against the card.
 *
 * @param {Theme} theme - The theme.
 * @param {Vision[]} visions - Visions to pre-compute.
 * @returns {Seen[]} The candidates.
 */
function candidates(theme: Theme, visions: Vision[]): Seen[] {
  const out: Seen[] = [];
  for (let l = 0.4; l <= 0.9001; l += 0.025) {
    for (let c = 0.05; c <= 0.2001; c += 0.025) {
      for (let h = 0; h < 360; h += 4) {
        const css = `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(1)})`;
        if (contrastRatio(css, BACKGROUND[theme]) >= 3) out.push(see(css, visions));
      }
    }
  }
  return out;
}

/**
 * Smallest gap from a candidate to a set of colours.
 *
 * @param {Seen} cand - The candidate.
 * @param {Seen[]} others - The colours it must stay away from.
 * @param {Vision[]} visions - The visions to compare under.
 * @returns {number} The smallest ΔE.
 */
function reach(cand: Seen, others: Seen[], visions: Vision[]): number {
  let min = Infinity;
  for (const o of others) min = Math.min(min, gap(cand, o, visions));
  return min;
}

/**
 * Extends the fixed colours to `size`: greedy farthest point, then coordinate refinement.
 *
 * @param {Seen[]} fixed - The twelve fixed colours.
 * @param {Seen[]} pool - The candidates.
 * @param {number} size - Final number of colours.
 * @param {Vision[]} visions - The visions to serve.
 * @returns {Seen[]} The fixed colours followed by the new ones.
 */
function extend(fixed: Seen[], pool: Seen[], size: number, visions: Vision[]): Seen[] {
  const chosen = [...fixed];
  while (chosen.length < size) {
    let best = pool[0];
    let bestScore = -1;
    for (const cand of pool) {
      const score = reach(cand, chosen, visions);
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    chosen.push(best);
  }
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = fixed.length; i < chosen.length; i += 1) {
      const others = chosen.filter((_, j) => j !== i);
      let best = chosen[i];
      let bestScore = reach(best, others, visions);
      for (const cand of pool) {
        const score = reach(cand, others, visions);
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
      chosen[i] = best;
    }
  }
  return chosen;
}

/**
 * Smallest distance among the first `count` colours under one vision.
 *
 * @param {Seen[]} colours - The colours.
 * @param {number} count - How many leading ones to compare.
 * @param {Vision} vision - The vision.
 * @returns {number} The smallest ΔE.
 */
function minAmong(colours: Seen[], count: number, vision: Vision): number {
  let min = Infinity;
  for (let i = 0; i < count; i += 1) {
    for (let j = i + 1; j < count; j += 1) min = Math.min(min, gap(colours[i], colours[j], [vision]));
  }
  return min;
}

const result: Record<string, Record<Theme, string[]>> = {};
const lines: string[] = [];

for (const table of Object.keys(FIXED_TABLE) as Table[]) {
  const visions = SERVES[table];
  for (const theme of ["light", "dark"] as const) {
    const fixed = FIXED_TABLE[table].map((p) => see(p[theme], VISIONS));
    const pool = candidates(theme, VISIONS);
    lines.push(`\n## ${table} · ${theme}  (${pool.length} candidates)`);
    lines.push(`baseline 12: ${visions.map((v) => `${v} ${minAmong(fixed, 12, v).toFixed(3)}`).join(" · ")}`);
    for (const size of SIZES) {
      const all = extend(fixed, pool, size, visions);
      const cells = PREFIXES.filter((p) => p <= size).map(
        (p) => `${p}: ${visions.map((v) => minAmong(all, p, v).toFixed(3)).join("/")}`,
      );
      const worstContrast = Math.min(...all.map((c) => contrastRatio(c.css, BACKGROUND[theme])));
      lines.push(`size ${size}  [${visions.join("/")}]  ${cells.join("  ")}  contrast≥${worstContrast.toFixed(2)}`);
      result[`${table}:${size}`] ??= { light: [], dark: [] };
      result[`${table}:${size}`][theme] = all.map((c) => c.css);
      if (size === 18) lines.push(`new: ${all.slice(FIXED).map((c) => c.css).join(", ")}`);
    }
  }
}

console.log(lines.join("\n"));
const out = join(__dirname, "../../artifacts/rw36");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "palette.json"), JSON.stringify(result, null, 2));
console.log(`\n[SEARCH] ${join(out, "palette.json")}`);
