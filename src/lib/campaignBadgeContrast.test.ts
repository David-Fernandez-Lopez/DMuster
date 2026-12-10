import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PALETTE } from "./campaignColor";
import { luminance, toLinear, toOklab, type Vec3 } from "./colorScience";

// RW-13 · the circle badge writes its tag in `ink` over a 35 % tint of the campaign's colour on the card: the text must read
// (4.5:1) in every slot, in both themes and in each colour-blind table of the stylesheet.

type Theme = "light" | "dark";

const CSS = readFileSync(join(__dirname, "../app/globals.css"), "utf8");
const CARD: Record<Theme, string> = { light: "#f8f3ea", dark: "#1c2c24" };
const INK: Record<Theme, string> = { light: "#43382c", dark: "#dee6da" };
const MIX = 0.35;

/**
 * OKLab → linear sRGB, clamped.
 *
 * @param {Vec3} lab - L, a, b.
 * @returns {Vec3} Linear sRGB.
 */
function fromOklab([L, a, b]: Vec3): Vec3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb: Vec3 = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return rgb.map((channel) => Math.min(1, Math.max(0, channel))) as Vec3;
}

/**
 * The tag's contrast: ink over `colour` mixed at 35 % into the card (an OKLab mix, close to CSS's OKLCH one because the card is
 * nearly neutral).
 *
 * @param {string} colour - The campaign colour (hex or `oklch()`).
 * @param {Theme} theme - The theme.
 * @returns {number} The contrast ratio.
 */
function tagContrast(colour: string, theme: Theme): number {
  const c = toOklab(toLinear(colour));
  const card = toOklab(toLinear(CARD[theme]));
  const mixed = fromOklab(c.map((value, i) => card[i] + (value - card[i]) * MIX) as Vec3);
  const fill = luminance(mixed);
  const ink = luminance(toLinear(INK[theme]));
  return (Math.max(fill, ink) + 0.05) / (Math.min(fill, ink) + 0.05);
}

/**
 * The `--campaign-N` colours of one colour-blind block of the stylesheet.
 *
 * @param {string} mode - The `data-color-vision` value.
 * @returns {Record<Theme, string>[]} Light and dark colour per slot.
 */
function readPalette(mode: string): Record<Theme, string>[] {
  const from = CSS.search(new RegExp(`:root\\[data-color-vision="${mode}"\\] \\{\\r?\\n  --campaign-0`));
  if (from < 0) throw new Error(`No campaign palette for ${mode}`);
  const body = CSS.slice(from, CSS.indexOf("}", from));
  const slots: Record<Theme, string>[] = [];
  for (const match of body.matchAll(/--campaign-(\d+):\s*light-dark\((oklch\([^)]*\)),\s*(oklch\([^)]*\))\)/g)) {
    slots[Number(match[1])] = { light: match[2], dark: match[3] };
  }
  return slots;
}

describe("the circle badge's tag", () => {
  describe.each(["light", "dark"] as const)("%s theme", (theme) => {
    it("reads at 4.5:1 on every slot of the default table", () => {
      const low = PALETTE.map((entry, slot) => ({ slot, ratio: tagContrast(entry[theme], theme) })).filter(({ ratio }) => ratio < 4.5);
      expect(low).toEqual([]);
    });

    it.each(["protan", "deutan", "tritan"])("reads at 4.5:1 on every slot of the %s table", (mode) => {
      const palette = readPalette(mode);
      expect(palette).toHaveLength(PALETTE.length);
      const low = palette.map((entry, slot) => ({ slot, ratio: tagContrast(entry[theme], theme) })).filter(({ ratio }) => ratio < 4.5);
      expect(low).toEqual([]);
    });
  });
});
