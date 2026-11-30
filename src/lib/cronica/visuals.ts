// Deterministic visual parameters of the chronicle (no text, no database):
// textures, sizes and damp stains. Same seeds as the prototype, so the viewer
// and the exported image always look the same.

/** Where CR-01 put the stain images. */
export const STAINS_PATH = "/cronica/manchas";

/**
 * Pseudo-random generator of the prototype (linear congruential, period 233280).
 *
 * @param {number} start - Initial seed.
 * @returns {() => number} A function returning numbers in [0, 1).
 */
function generator(start: number): () => number {
  let seed = start;
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

/**
 * Rotation and flip of a page's parchment texture. Seeded by the card and the
 * player's id, so a screen looks the same in the viewer and in the image.
 *
 * @param {string} card - Screen id.
 * @param {string} [variantKey] - The player's id.
 * @returns {{ rot: number; flip: 1 | -1 }} Degrees and horizontal flip.
 */
export function textureFor(card: string, variantKey = ""): { rot: number; flip: 1 | -1 } {
  const seed = [...(card + variantKey)].reduce((a, c) => a * 31 + c.charCodeAt(0), 11) % 233280;
  const rnd = generator(seed);
  return { rot: Math.round(rnd() * 360), flip: rnd() > 0.5 ? -1 : 1 };
}

/**
 * Measures of an illuminated number: smaller when the screen also has bars,
 * rows, or a kicker and a note; a narrower font for three digits or more.
 *
 * @param {number | string} value - The number shown.
 * @param {boolean} small - Whether the screen is busy.
 * @returns {{ height: number; minWidth: number; paddingX: number; fontSize: number }} Pixels.
 */
export function illumSize(value: number | string, small: boolean) {
  const digits = String(value).length;
  const height = small ? 120 : 164;
  return {
    height,
    minWidth: height,
    paddingX: Math.round(height * 0.16),
    fontSize: Math.round(height * (digits >= 3 ? 0.58 : 0.74)),
  };
}

/**
 * Size of the player's name on the cover (× 0.72 in the summary).
 *
 * @param {string} name - The name.
 * @returns {number} Font size in px.
 */
export function nameSize(name: string): number {
  return name.length <= 5 ? 52 : name.length <= 7 ? 44 : 36;
}

/**
 * Size of the archetype title.
 *
 * @param {string} title - The translated title.
 * @returns {number} Font size in px.
 */
export function archSize(title: string): number {
  return title.length <= 10 ? 36 : title.length <= 16 ? 30 : 24;
}

/** One damp stain on a page, positioned in % of the page area. */
export type Stain = { src: string; left: number; top: number; width: number; rot: number; opacity: number };

/**
 * The 2 or 3 damp stains of a page (a big one, a small one opposite and maybe a
 * crack in a corner), fixed per screen. Each is drawn absolutely positioned,
 * width in %, rotated, with that opacity and `mix-blend-mode: multiply`.
 *
 * @param {string} card - Screen id.
 * @returns {Stain[]} The stains.
 */
export function stainsFor(card: string): Stain[] {
  const rnd = generator([...card].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) * 9301 + 49297);
  const pick = <T,>(items: T[]): T => items[Math.floor(rnd() * items.length)];
  const BIG = ["b1", "b2", "b3", "b4", "b5", "h1", "h2", "h3"];
  const SMALL = ["b1", "b2", "b3", "b4", "b5"];
  const CRACK = ["g1", "g2"];
  const edges = [
    [-28, -18],
    [52, -22],
    [-30, 58],
    [48, 62],
    [-34, 22],
    [56, 24],
  ];
  const first = pick(edges);
  const second = edges[(edges.indexOf(first) + 3) % edges.length];
  const out: Stain[] = [];
  const add = (img: string, left: number, top: number, width: number, rot: number, opacity: string) =>
    out.push({ src: `${STAINS_PATH}/${img}.png`, left, top, width, rot, opacity: Number(opacity) });

  add(pick(BIG), first[0] + rnd() * 8, first[1] + rnd() * 8, 78 + rnd() * 22, Math.round(rnd() * 360), (0.8 + rnd() * 0.2).toFixed(2));
  add(pick(SMALL), second[0] + 20 + rnd() * 10, second[1] + 10 + rnd() * 10, 34 + rnd() * 18, Math.round(rnd() * 360), (0.6 + rnd() * 0.3).toFixed(2));
  if (rnd() > 0.35) {
    const corner = pick([
      [-12, -8],
      [62, -10],
      [-14, 80],
      [60, 78],
    ]);
    add(pick(CRACK), corner[0], corner[1], 50 + rnd() * 14, Math.round(rnd() * 360), (0.7 + rnd() * 0.3).toFixed(2));
  }
  return out;
}
