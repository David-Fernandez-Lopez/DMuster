import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PALETTE_SIZE } from "./campaignColor";
import { contrastRatio, deltaE, type Vision } from "./colorScience";
import { COLOR_VISIONS, type ColorVision } from "./colorVision";

/*
 * Re-checks the campaign palettes tuned for each colour-blind type (the
 * `--campaign-N` variables inside the `[data-color-vision]` blocks of globals.css)
 * by parsing the stylesheet itself, so they cannot be edited into something worse
 * without a test failing. Per type, for the first 6, 10 and 12 slots and in each
 * theme: the smallest distance between two colours as that person sees them, a
 * floor under normal vision (partial colour blindness sits in between), and 3:1
 * contrast against the card (WCAG 1.4.11).
 */

type Theme = "light" | "dark";

const CSS = readFileSync(join(__dirname, "../app/globals.css"), "utf8");

/** Card backgrounds of the two themes (globals.css: --color-bg-elevated). */
const BACKGROUND: Record<Theme, string> = { light: "#f8f3ea", dark: "#1c2c24" };

/** The vision each type is tuned for. */
const VISION: Partial<Record<ColorVision, Vision>> = {
  protan: "protanopia",
  deutan: "deuteranopia",
  tritan: "tritanopia",
};

/**
 * Reads the `--campaign-N: light-dark(a, b)` variables of a type's block.
 *
 * @param {string} mode - The `data-color-vision` value.
 * @returns {Record<Theme, string>[]} Light and dark colour of each slot, in slot order.
 */
function readCampaignPalette(mode: string): Record<Theme, string>[] {
  const start = CSS.indexOf(`:root[data-color-vision="${mode}"] {\r\n  --campaign-0`);
  const alt = CSS.indexOf(`:root[data-color-vision="${mode}"] {\n  --campaign-0`);
  const from = start >= 0 ? start : alt;
  if (from < 0) throw new Error(`No campaign palette for ${mode} in globals.css`);
  const body = CSS.slice(from, CSS.indexOf("}", from));
  const slots: Record<Theme, string>[] = [];
  for (const match of body.matchAll(
    /--campaign-(\d+):\s*light-dark\((oklch\([^)]*\)),\s*(oklch\([^)]*\))\)/g,
  )) {
    slots[Number(match[1])] = { light: match[2], dark: match[3] };
  }
  return slots;
}

/**
 * Smallest ΔE between any two of the first `count` colours.
 *
 * @param {string[]} colours - CSS colours.
 * @param {number} count - How many leading colours to compare.
 * @param {Vision} vision - The vision to simulate.
 * @returns {number} The smallest ΔE.
 */
function minDistance(colours: string[], count: number, vision: Vision): number {
  let min = Infinity;
  for (let i = 0; i < count; i += 1) {
    for (let j = i + 1; j < count; j += 1) {
      min = Math.min(min, deltaE(colours[i], colours[j], vision));
    }
  }
  return min;
}

it("declares a campaign palette for exactly the types it is tuned for", () => {
  expect(Object.keys(VISION).sort()).toEqual(
    COLOR_VISIONS.filter((mode) => mode !== "all").sort(),
  );
});

describe.each(Object.keys(VISION) as ColorVision[])("campaign palette %s", (mode) => {
  const palette = readCampaignPalette(mode);

  it("has one colour per validated slot", () => {
    expect(palette).toHaveLength(PALETTE_SIZE);
    for (const slot of palette) {
      expect(slot.light).toMatch(/^oklch\(/);
      expect(slot.dark).toMatch(/^oklch\(/);
    }
  });

  describe.each(["light", "dark"] as const)("%s theme", (theme) => {
    const colours = palette.map((slot) => slot[theme]);

    it.each([6, 10, 12])("keeps the first %i slots apart for that vision", (count) => {
      // ≈0.02 is barely distinguishable; the tables were optimised well above that.
      expect(minDistance(colours, count, VISION[mode]!)).toBeGreaterThanOrEqual(0.09);
    });

    it.each([6, 10, 12])("keeps the first %i slots apart under normal vision too", (count) => {
      expect(minDistance(colours, count, "normal")).toBeGreaterThanOrEqual(0.08);
    });

    it.each([14, 16, 18])("keeps the first %i slots apart for that vision and under normal vision (extension floor)", (count) => {
      expect(minDistance(colours, count, VISION[mode]!)).toBeGreaterThanOrEqual(0.05);
      expect(minDistance(colours, count, "normal")).toBeGreaterThanOrEqual(0.05);
    });

    it("keeps every colour at least 3:1 against the card background (WCAG 1.4.11)", () => {
      for (const colour of colours) {
        expect(contrastRatio(colour, BACKGROUND[theme])).toBeGreaterThanOrEqual(3);
      }
    });
  });
});
