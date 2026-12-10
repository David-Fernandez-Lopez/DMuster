/*
 * Per-campaign colours. A campaign stores a small integer, its *slot*, never a
 * colour: the slot maps to an OKLCH colour with its own light and dark
 * variants, so the palette follows the theme and nothing free-form needs
 * validating. Slots are unique across campaigns (enforced by the services).
 *
 * Slots 0–17 come from `PALETTE`, a table chosen by an optimiser rather than by
 * eye: it maximises the smallest distance (OKLab ΔE) between any two colours
 * under normal vision and under protanopia, deuteranopia and tritanopia
 * (Machado 2009, full severity), with every colour at least 3:1 against the card
 * background (WCAG 1.4.11). Each theme has its own table, ordered so that any
 * prefix is already well separated: a new campaign takes the first free slot.
 * `campaignColor.test.ts` recomputes those guarantees, so the table cannot be
 * edited into something worse without a test failing. Slots 0–11 are the original
 * twelve and **never change** (campaigns keep their colour); 12–17 (RW-36) were
 * searched as an extension with `scripts/design/searchCampaignPalette.ts`, as far
 * as possible from the twelve and from each other, so their floor is lower
 * (ΔE ≥ 0.05, still clearly distinguishable). Slots from 18 up (19+ campaigns, or
 * a slot picked by hand) fall back to a golden-angle formula that never runs out
 * but carries no colour-blindness guarantee.
 *
 * Colour-blind modes: the table above is the compromise that holds up under all
 * three visions. A person who has picked their type in the profile gets a table
 * tuned for it instead, declared in `globals.css` as `--campaign-0 … --campaign-17`
 * inside the `[data-color-vision]` block of each type (protan, deutan, tritan).
 * `campaignColor` reads that variable and falls back to the table here, so without a
 * mode (or with `all`) nothing is declared and the table applies. Those per-type
 * tables are re-checked by `campaignColorVision.test.ts`.
 *
 * Colour never travels alone: a tag or a name is always shown next to it.
 */

/** One palette entry: the same slot's colour in each theme. */
type PaletteEntry = { light: string; dark: string };

/** The validated colours, slots 0–17. See the file header for what they guarantee. */
export const PALETTE: readonly PaletteEntry[] = [
  { light: "oklch(0.63 0.173 261.6)", dark: "oklch(0.62 0.19 292.2)" },
  { light: "oklch(0.4 0.077 64.3)", dark: "oklch(0.883 0.19 197.6)" },
  { light: "oklch(0.63 0.128 98.5)", dark: "oklch(0.86 0.177 102.1)" },
  { light: "oklch(0.464 0.153 237.4)", dark: "oklch(0.703 0.126 27.9)" },
  { light: "oklch(0.563 0.099 24.1)", dark: "oklch(0.763 0.143 274.2)" },
  { light: "oklch(0.55 0.176 309.4)", dark: "oklch(0.62 0.121 71.7)" },
  { light: "oklch(0.63 0.071 281.3)", dark: "oklch(0.809 0.17 40.2)" },
  { light: "oklch(0.476 0.115 358.2)", dark: "oklch(0.62 0.18 0.6)" },
  { light: "oklch(0.504 0.154 116.2)", dark: "oklch(0.749 0.165 112)" },
  { light: "oklch(0.4 0.171 345)", dark: "oklch(0.802 0.11 182.2)" },
  { light: "oklch(0.4 0.125 280.3)", dark: "oklch(0.9 0.095 145.6)" },
  { light: "oklch(0.556 0.172 191.8)", dark: "oklch(0.66 0.108 253.5)" },
  { light: "oklch(0.45 0.2 296)", dark: "oklch(0.55 0.15 248)" },
  { light: "oklch(0.65 0.2 352)", dark: "oklch(0.55 0.05 84)" },
  { light: "oklch(0.55 0.2 32)", dark: "oklch(0.725 0.1 196)" },
  { light: "oklch(0.55 0.2 280)", dark: "oklch(0.825 0.15 276)" },
  { light: "oklch(0.65 0.1 40)", dark: "oklch(0.7 0.175 288)" },
  { light: "oklch(0.45 0.2 16)", dark: "oklch(0.575 0.175 336)" },
];

/** Number of slots in `PALETTE`, the ones the colour picker offers. */
export const PALETTE_SIZE = PALETTE.length;

/** How many swatches the colour picker offers (the current slot is always added). */
export const PICKER_SLOT_COUNT = PALETTE_SIZE;

/** Largest slot a payload may carry. */
export const MAX_COLOR_SLOT = 99;

/** Golden angle in degrees: successive fallback slots land far from every earlier one. */
const GOLDEN_ANGLE = 137.508;

/** Hue of the first fallback slot, in degrees. */
const HUE_OFFSET = 25;

/** Lightness levels the fallback cycles through, for the light and the dark theme. */
const LIGHT_LEVELS = [0.5, 0.6, 0.7] as const;
const DARK_LEVELS = [0.68, 0.76, 0.84] as const;

/** Chroma the fallback uses in the light and the dark theme. */
const LIGHT_CHROMA = 0.14;
const DARK_CHROMA = 0.13;

/**
 * Hue of a fallback slot, in degrees (0 ≤ hue < 360).
 *
 * @param {number} slot - The slot, a non-negative integer.
 * @returns {number} The hue.
 */
export function campaignHue(slot: number): number {
  return (HUE_OFFSET + slot * GOLDEN_ANGLE) % 360;
}

/**
 * The CSS colour of a slot, with its light and dark variants (`light-dark()`
 * follows the page's `color-scheme`, like every token in globals.css). For the
 * validated slots it is `var(--campaign-N, <table colour>)`: a colour-blind mode
 * overrides the variable with a palette tuned for that vision, otherwise the
 * fallback (the table of this file) applies.
 *
 * @param {number} slot - The slot, a non-negative integer.
 * @returns {string} A CSS colour: `var(--campaign-N, light-dark(...))` or `light-dark(...)`.
 */
export function campaignColor(slot: number): string {
  const entry = PALETTE[slot];
  if (entry) {
    return `var(--campaign-${slot}, light-dark(${entry.light}, ${entry.dark}))`;
  }
  const hue = campaignHue(slot).toFixed(1);
  const level = slot % LIGHT_LEVELS.length;
  return (
    `light-dark(oklch(${LIGHT_LEVELS[level]} ${LIGHT_CHROMA} ${hue}), ` +
    `oklch(${DARK_LEVELS[level]} ${DARK_CHROMA} ${hue}))`
  );
}

/**
 * The light-theme tone of a slot's colour as a plain CSS colour (no
 * `light-dark()`, no colour-blind override). For surfaces with their own fixed
 * palette, such as the Crónica's parchment, which follows neither the theme
 * nor the colour-blind modes.
 *
 * @param {number} slot - The slot, a non-negative integer.
 * @returns {string} An `oklch()` colour.
 */
export function campaignLightColor(slot: number): string {
  const entry = PALETTE[slot];
  if (entry) return entry.light;
  const hue = campaignHue(slot).toFixed(1);
  return `oklch(${LIGHT_LEVELS[slot % LIGHT_LEVELS.length]} ${LIGHT_CHROMA} ${hue})`;
}

/**
 * A soft background tint of a slot's colour, for tag pills.
 *
 * @param {number} slot - The slot, a non-negative integer.
 * @returns {string} A CSS colour.
 */
export function campaignTint(slot: number): string {
  return `color-mix(in oklch, ${campaignColor(slot)} 22%, var(--color-bg-elevated))`;
}

/**
 * The fill of a campaign's circle badge (RW-13): the colour at 35 % over the card background.
 *
 * @param {number} slot - The slot, a non-negative integer.
 * @returns {string} A CSS colour.
 */
export function campaignFill(slot: number): string {
  return `color-mix(in oklch, ${campaignColor(slot)} 35%, var(--color-bg-elevated))`;
}

/**
 * The smallest slot nobody uses yet: what a new campaign gets by default.
 *
 * @param {number[]} used - Slots already taken, in any order, repeats allowed.
 * @returns {number} The smallest non-negative integer not in `used`.
 */
export function nextFreeSlot(used: number[]): number {
  const taken = new Set(used);
  let slot = 0;
  while (taken.has(slot)) {
    slot += 1;
  }
  return slot;
}
