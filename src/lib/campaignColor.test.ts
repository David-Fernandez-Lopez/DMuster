import {
  campaignColor,
  campaignTint,
  nextFreeSlot,
  PALETTE,
  PALETTE_SIZE,
  PICKER_SLOT_COUNT,
} from "./campaignColor";

import { contrastRatio, deltaE, VISIONS, type Vision } from "./colorScience";

/** Card backgrounds of the two themes (globals.css: --color-bg-elevated). */
const BACKGROUND = { light: "#f8f3ea", dark: "#1c2c24" } as const;

/**
 * Smallest OKLab distance between any two of the first `count` colours of a theme.
 *
 * @param {"light" | "dark"} theme - The theme.
 * @param {number} count - How many leading slots to compare.
 * @param {Vision} vision - The vision to simulate.
 * @returns {number} The smallest ΔE.
 */
function minDistance(theme: "light" | "dark", count: number, vision: Vision): number {
  const colours = PALETTE.slice(0, count).map((entry) => entry[theme]);
  let min = Infinity;
  for (let i = 0; i < colours.length; i += 1) {
    for (let j = i + 1; j < colours.length; j += 1) {
      min = Math.min(min, deltaE(colours[i], colours[j], vision));
    }
  }
  return min;
}

describe("PALETTE quality", () => {
  it("has eighteen colours the picker offers", () => {
    expect(PALETTE_SIZE).toBe(18);
    expect(PICKER_SLOT_COUNT).toBe(PALETTE_SIZE);
  });

  describe.each(["light", "dark"] as const)("%s theme", (theme) => {
    it.each([6, 10, 12])("keeps the first %i slots apart under every vision", (count) => {
      for (const vision of VISIONS) {
        // ≈0.02 is barely distinguishable; the table was optimised well above that.
        const floor = vision === "normal" ? 0.08 : 0.06;
        expect(minDistance(theme, count, vision)).toBeGreaterThanOrEqual(floor);
      }
    });

    it.each([14, 16, 18])("keeps the first %i slots apart under every vision (extension floor)", (count) => {
      for (const vision of VISIONS) {
        expect(minDistance(theme, count, vision)).toBeGreaterThanOrEqual(0.05);
      }
    });

    it("keeps every colour at least 3:1 against the card background (WCAG 1.4.11)", () => {
      for (const entry of PALETTE) {
        expect(contrastRatio(entry[theme], BACKGROUND[theme])).toBeGreaterThanOrEqual(3);
      }
    });
  });
});

describe("the original twelve slots", () => {
  it("keep their colour, so existing campaigns look the same (RW-36)", () => {
    expect(PALETTE.slice(0, 12).map((entry) => `${entry.light} | ${entry.dark}`)).toEqual([
      "oklch(0.63 0.173 261.6) | oklch(0.62 0.19 292.2)",
      "oklch(0.4 0.077 64.3) | oklch(0.883 0.19 197.6)",
      "oklch(0.63 0.128 98.5) | oklch(0.86 0.177 102.1)",
      "oklch(0.464 0.153 237.4) | oklch(0.703 0.126 27.9)",
      "oklch(0.563 0.099 24.1) | oklch(0.763 0.143 274.2)",
      "oklch(0.55 0.176 309.4) | oklch(0.62 0.121 71.7)",
      "oklch(0.63 0.071 281.3) | oklch(0.809 0.17 40.2)",
      "oklch(0.476 0.115 358.2) | oklch(0.62 0.18 0.6)",
      "oklch(0.504 0.154 116.2) | oklch(0.749 0.165 112)",
      "oklch(0.4 0.171 345) | oklch(0.802 0.11 182.2)",
      "oklch(0.4 0.125 280.3) | oklch(0.9 0.095 145.6)",
      "oklch(0.556 0.172 191.8) | oklch(0.66 0.108 253.5)",
    ]);
  });
});

describe("campaignColor / campaignTint", () => {
  it("reads a per-vision variable, falling back to the table, for slots 0–17", () => {
    expect(campaignColor(3)).toBe(
      `var(--campaign-3, light-dark(${PALETTE[3].light}, ${PALETTE[3].dark}))`,
    );
  });

  it("falls back to a generated colour from slot 18 on", () => {
    expect(campaignColor(18)).toMatch(/^light-dark\(oklch\(.+\), oklch\(.+\)\)$/);
    expect(campaignColor(18)).not.toContain("var(");
  });

  it("differs from slot to slot, fallback included", () => {
    const colors = Array.from({ length: 24 }, (_, slot) => campaignColor(slot));
    expect(new Set(colors).size).toBe(24);
  });

  it("builds the tint from the same colour", () => {
    expect(campaignTint(3)).toContain(campaignColor(3));
  });
});

describe("nextFreeSlot", () => {
  it("starts at 0 for no campaigns", () => {
    expect(nextFreeSlot([])).toBe(0);
  });

  it("takes the smallest free slot, filling gaps first", () => {
    expect(nextFreeSlot([0, 1, 3])).toBe(2);
    expect(nextFreeSlot([2, 0, 1])).toBe(3);
  });

  it("copes with repeats", () => {
    expect(nextFreeSlot([0, 0, 1, 1])).toBe(2);
  });
});
