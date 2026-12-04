import { readFileSync } from "node:fs";
import { join } from "node:path";

import { contrastRatio, deltaE, type Vision } from "./colorScience";
import { COLOR_VISIONS, type ColorVision } from "./colorVision";

/*
 * Re-checks every colour-blind palette (the `[data-color-vision]` blocks of
 * globals.css) by parsing the stylesheet itself, so the tokens cannot be edited
 * into something worse without a test failing. It guarantees, per palette:
 *   - the five states (S/O/T/N/B) stay apart under normal vision and under the
 *     vision it is tuned for (`all`: under protanopia, deuteranopia and
 *     tritanopia alike);
 *   - state colours read as text on the page and on their own soft tint, and
 *     the text drawn on a solid fill reads on it (WCAG 1.4.3, 4.5:1);
 *   - muted ink, brand and borders keep their contrast (1.4.3 / 1.4.11);
 *   - the v2 tokens (RW-06): dark `on-status` text reads on every `<state>-fill` and the
 *     fills stay apart; `crit` (gold) and `fumble` (crimson) read as text on their tint
 *     and on the card and stay apart from `t` and `n` (and each other) under all four
 *     visions; the wood's ink reads on the wood; `ground-ink` reads on the page.
 * The default palette (no `data-color-vision`) is checked the same way.
 */

type Theme = "light" | "dark";
type Tokens = Record<string, Record<Theme, string>>;

const CSS = readFileSync(join(__dirname, "../app/globals.css"), "utf8");

/**
 * Expands a 3-digit hex colour to 6 digits.
 *
 * @param {string} hex - `#rgb` or `#rrggbb`.
 * @returns {string} `#rrggbb`.
 */
function expandHex(hex: string): string {
  return hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join("")}` : hex;
}

/**
 * Reads the `--color-*: light-dark(a, b)` tokens declared in the first rule whose
 * selector starts with `selector`.
 *
 * @param {string} selector - The exact selector text, e.g. `:root`.
 * @returns {Tokens} Light and dark value per token name (without `--color-`).
 */
function readBlock(selector: string): Tokens {
  const start = CSS.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in globals.css`);
  const body = CSS.slice(start, CSS.indexOf("\n}", start));
  const tokens: Tokens = {};
  for (const match of body.matchAll(
    /--color-([a-z-]+):\s*light-dark\((#[0-9a-f]{3,6}),\s*(#[0-9a-f]{3,6})\)/gi,
  )) {
    tokens[match[1]] = { light: expandHex(match[2]), dark: expandHex(match[3]) };
  }
  // A single value (`--color-on-status: #12201a;`) holds in both themes.
  for (const match of body.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{3,6});/gi)) {
    tokens[match[1]] = { light: expandHex(match[2]), dark: expandHex(match[2]) };
  }
  return tokens;
}

type Palette = ColorVision | "normal";

/** Per palette: the visions it must hold up under and the smallest ΔE it must keep. */
const MODES: Record<Palette, { visions: Vision[]; minDelta: number }> = {
  // The default colours: tuned for normal vision only.
  normal: { visions: ["normal"], minDelta: 0.07 },
  all: { visions: ["normal", "protanopia", "deuteranopia", "tritanopia"], minDelta: 0.09 },
  protan: { visions: ["normal", "protanopia"], minDelta: 0.14 },
  deutan: { visions: ["normal", "deuteranopia"], minDelta: 0.15 },
  tritan: { visions: ["normal", "tritanopia"], minDelta: 0.15 },
};

const COMMON = readBlock(":root[data-color-vision]");
const STATES = ["s", "o", "t", "n", "b"] as const;
const PALETTES = ["normal", ...COLOR_VISIONS] as const;

/** Tokens every palette block must define (they differ per vision). */
const PER_PALETTE_TOKENS = [
  ...STATES.map((state) => `${state}-fill`),
  "crit",
  "crit-soft",
  "fumble",
  "fumble-soft",
];
/** The smallest ΔE the five `<state>-fill` colours keep between them (the states keep more). */
const FILL_MIN_DELTA = 0.07;
/** The smallest ΔE of `crit` from `t` and `fumble` from `n` (and between them), under all four visions. */
const CRIT_FUMBLE_MIN_DELTA = 0.05;

it("has a palette block and a threshold for every colour vision the profile offers", () => {
  expect(Object.keys(MODES).sort()).toEqual([...PALETTES].sort());
  for (const mode of COLOR_VISIONS) {
    expect(CSS).toContain(`:root[data-color-vision="${mode}"] {`);
  }
});

it("defines the per-palette v2 tokens in every palette block", () => {
  for (const mode of COLOR_VISIONS) {
    const block = readBlock(`:root[data-color-vision="${mode}"]`);
    for (const name of PER_PALETTE_TOKENS) expect({ mode, name, defined: name in block }).toEqual({ mode, name, defined: true });
  }
  const root = readBlock(":root");
  for (const name of [...PER_PALETTE_TOKENS, "on-status", "ground-ink", "wood", "wood-edge", "wood-ink", "wood-muted", "wood-rune"]) {
    expect({ name, defined: name in root }).toEqual({ name, defined: true });
  }
});

describe.each(PALETTES)("palette %s", (mode) => {
  // The defaults of :root, then (colour-blind palettes) the common block, then this mode's tokens.
  const PALETTE: Tokens =
    mode === "normal"
      ? readBlock(":root")
      : { ...readBlock(":root"), ...COMMON, ...readBlock(`:root[data-color-vision="${mode}"]`) };

  /**
   * This palette's value of a token in a theme.
   *
   * @param {string} name - Token name without `--color-`.
   * @param {Theme} theme - The theme.
   * @returns {string} A `#rrggbb` colour.
   */
  function token(name: string, theme: Theme): string {
    const value = PALETTE[name]?.[theme];
    if (!value) throw new Error(`Missing token --color-${name} (${theme})`);
    return value;
  }

  describe.each(["light", "dark"] as const)("%s theme", (theme) => {
    it("keeps the five states apart under every vision it covers", () => {
      for (const vision of MODES[mode].visions) {
        for (let i = 0; i < STATES.length; i += 1) {
          for (let j = i + 1; j < STATES.length; j += 1) {
            // ≈0.02 is barely distinguishable; the values were optimised well above that.
            expect(deltaE(token(STATES[i], theme), token(STATES[j], theme), vision)).toBeGreaterThanOrEqual(
              MODES[mode].minDelta,
            );
          }
        }
      }
    });

    // The default palette's state colours are for icons, pills and charts (in Pergamino the pill's text is
    // ink, RW-10), so only the colour-blind palettes promise text-grade contrast for the colour itself.
    if (mode !== "normal") {
      it.each(STATES)("state %s reads as text on the page, on its tint and under its fill text", (state) => {
      const strong = token(state, theme);
      expect(contrastRatio(strong, token("bg", theme))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(strong, token("bg-elevated", theme))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(strong, token(`${state}-soft`, theme))).toBeGreaterThanOrEqual(4.5);
    });
    }

    // The error and destructive red is text everywhere (messages, the delete buttons): it has to read on the card.
    it("reads the No colour as text on the card, in every palette", () => {
      expect(contrastRatio(token("n", theme), token("bg-elevated", theme))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(STATES)("dark text reads on the %s fill (5:1 targeted, 4.5:1 required)", (state) => {
      expect(contrastRatio(token("on-status", theme), token(`${state}-fill`, theme))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the five fills apart under every vision the palette covers", () => {
      for (const vision of MODES[mode].visions) {
        for (let i = 0; i < STATES.length; i += 1) {
          for (let j = i + 1; j < STATES.length; j += 1) {
            expect(
              deltaE(token(`${STATES[i]}-fill`, theme), token(`${STATES[j]}-fill`, theme), vision),
            ).toBeGreaterThanOrEqual(FILL_MIN_DELTA);
          }
        }
      }
    });

    it.each(["crit", "fumble"])("%s reads on its tint, on the card and on the page", (kind) => {
      const color = token(kind, theme);
      expect(contrastRatio(color, token(`${kind}-soft`, theme))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(color, token("bg-elevated", theme))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(color, token("bg", theme))).toBeGreaterThanOrEqual(4.5);
    });

    it("tells crit from t, fumble from n, and the two from each other, under all four visions", () => {
      for (const vision of ["normal", "protanopia", "deuteranopia", "tritanopia"] as const) {
        expect(deltaE(token("crit", theme), token("t", theme), vision)).toBeGreaterThanOrEqual(CRIT_FUMBLE_MIN_DELTA);
        expect(deltaE(token("fumble", theme), token("n", theme), vision)).toBeGreaterThanOrEqual(CRIT_FUMBLE_MIN_DELTA);
        expect(deltaE(token("crit", theme), token("fumble", theme), vision)).toBeGreaterThanOrEqual(CRIT_FUMBLE_MIN_DELTA);
      }
    });

    it("shows the current navigation item on the wood: the brand pill (Bosque) or a cream one (Pergamino)", () => {
      if (theme === "dark") {
        expect(contrastRatio(token("on-brand", theme), token("brand", theme))).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(token("brand", theme), token("wood", theme))).toBeGreaterThanOrEqual(3);
      } else {
        expect(contrastRatio(token("brand", theme), token("bg-elevated", theme))).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(token("bg-elevated", theme), token("wood", theme))).toBeGreaterThanOrEqual(3);
      }
    });

    it("reads the wood's ink on the wood, and the ground's ink on the page", () => {
      expect(contrastRatio(token("wood-ink", theme), token("wood", theme))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(token("wood-muted", theme), token("wood", theme))).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(token("ground-ink", theme), token("bg", theme))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps muted ink readable on the card, and on the page", () => {
      if (mode !== "normal") return;
      const muted = token("ink-muted", theme);
      expect(contrastRatio(muted, token("bg-elevated", theme))).toBeGreaterThanOrEqual(4.5);
      // On the page it reads in Pergamino (#6f6150, RW-06); Bosque's lighter ink is for cards.
      if (theme === "light") expect(contrastRatio(muted, token("bg", theme))).toBeGreaterThanOrEqual(4.5);
    });

    if (mode !== "normal") {
      it("keeps muted ink readable on every surface", () => {
        const muted = token("ink-muted", theme);
        for (const surface of ["bg", "bg-elevated", "brand-soft"]) {
          expect(contrastRatio(muted, token(surface, theme))).toBeGreaterThanOrEqual(4.5);
        }
      });
    }

    it("keeps brand readable as text, as a fill and against its tint", () => {
      if (mode === "normal") {
        expect(contrastRatio(token("on-brand", theme), token("brand", theme))).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(token("brand", theme), token("bg-elevated", theme))).toBeGreaterThanOrEqual(4.5);
        return;
      }
      const brand = token("brand", theme);
      for (const surface of ["bg", "bg-elevated", "brand-soft"]) {
        expect(contrastRatio(brand, token(surface, theme))).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(token("on-brand", theme), brand)).toBeGreaterThanOrEqual(4.5);
    });

    it("reads the page's ink on the stained Pergamino ground (≈ #ba9985, the darkest tone measured)", () => {
      if (theme === "light") expect(contrastRatio(token("ground-ink", "light"), "#ba9985")).toBeGreaterThanOrEqual(5.9);
    });

    // The default borders are decorative (never a meaning by themselves); colour-blind modes strengthen them.
    if (mode !== "normal") {
      it("draws borders at 3:1 and keeps the brand tint visible against the card", () => {
        expect(contrastRatio(token("border", theme), token("bg-elevated", theme))).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(token("border", theme), token("bg", theme))).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(token("brand-soft", theme), token("bg-elevated", theme))).toBeGreaterThanOrEqual(1.3);
      });
    }
  });
});
