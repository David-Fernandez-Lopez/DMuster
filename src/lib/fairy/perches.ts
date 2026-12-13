import type { Point } from "./fairyPath";

/**
 * Perches (FA-01): the places on the screen where the fairy lands. Any element marks itself as one with
 * `data-fairy-perch="<name>"` and, optionally:
 * - `data-fairy-perch-side`: on its top edge (`top`, `top-left`, `top-right`, the default) or beside it, level with it
 *   (`start` on its left, `end` on its right), always outside the element so she never covers its text;
 * - `data-fairy-perch-at`: where along that edge, from 0 to 1 (left to right on the top edge, top to bottom beside it;
 *   `top-left` and `top-right` ignore it).
 * The controller measures them and these pure rules decide where exactly she sits and which one she picks.
 */

/** The attribute that makes an element a perch, the side she sits on and where along it. */
export const PERCH_ATTRIBUTE = "data-fairy-perch";
export const PERCH_SIDE_ATTRIBUTE = "data-fairy-perch-side";
export const PERCH_AT_ATTRIBUTE = "data-fairy-perch-at";

/** The wordmark of the navigation bar: always on screen, so it is where she goes when nothing else will do. */
export const LOGO_PERCH = "logo";

/** A Panel's wooden header (FA-03): while a panel is open she sits there, beside its close button. */
export const PANEL_PERCH = "panel";

export const PERCH_SIDES = ["top", "top-left", "top-right", "start", "end"] as const;
export type PerchSide = (typeof PERCH_SIDES)[number];

/** The box of an element, as `getBoundingClientRect` gives it. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** One measured perch. */
export interface PerchCandidate {
  name: string;
  side: PerchSide;
  /** Where along the side, 0–1, or null for its middle. */
  at: number | null;
  box: Box;
  /** Inside the navigation bar, which never scrolls away and may be perched on although it is above `navBottom`. */
  inNav: boolean;
  /**
   * Inside a Panel's overlay, which covers the fade under the bar: such a perch only has to clear the bar itself
   * (`barBottom`), not the fade.
   */
  inOverlay?: boolean;
}

/** How far beside an element she sits on `start` / `end`: her centre this fraction of her size out from its edge. */
const BESIDE_GAP = 0.3;

/**
 * Reads a side attribute, falling back to `top-right` for a missing or unknown value.
 *
 * @param {string | null | undefined} raw
 * @returns {PerchSide}
 */
export function parsePerchSide(raw: string | null | undefined): PerchSide {
  return (PERCH_SIDES as readonly string[]).includes(raw ?? "") ? (raw as PerchSide) : "top-right";
}

/**
 * Reads a position attribute: a number from 0 to 1, or null (the middle) when missing or out of range.
 *
 * @param {string | null | undefined} raw
 * @returns {number | null}
 */
export function parsePerchAt(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw.trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
}

/**
 * Where the centre of her sprite goes on a perch, before it is held on screen. On a top side her body rests on the edge,
 * a quarter of her size above it; beside the element (`start` / `end`) she floats level with it, just outside it. Either
 * way she is outside the element and never covers its content.
 *
 * @param {Pick<PerchCandidate, "box" | "side" | "at">} perch
 * @param {number} size - Her sprite's size in px.
 * @returns {Point}
 */
export function seatOf({ box, side, at }: Pick<PerchCandidate, "box" | "side" | "at">, size: number): Point {
  const right = box.left + box.width;
  if (side === "start" || side === "end") {
    return {
      x: side === "start" ? box.left - size * BESIDE_GAP : right + size * BESIDE_GAP,
      y: box.top + box.height * (at ?? 0.5),
    };
  }
  const inset = Math.min(size * 0.5, box.width / 2);
  const x = side === "top" ? box.left + box.width * (at ?? 0.5) : side === "top-left" ? box.left + inset : right - inset;
  return { x, y: box.top - size * 0.25 };
}

/**
 * Where the centre of her sprite goes to sit on a perch (`seatOf`), held inside the viewport by half her size so she is
 * never cut off (on the wordmark at the very top of a phone she rises no higher than the screen's edge).
 *
 * @param {Pick<PerchCandidate, "box" | "side" | "at">} perch
 * @param {number} size - Her sprite's size in px.
 * @param {{ width: number; height: number }} viewport
 * @returns {Point}
 */
export function perchPoint(
  perch: Pick<PerchCandidate, "box" | "side" | "at">,
  size: number,
  viewport: { width: number; height: number },
): Point {
  const seat = seatOf(perch, size);
  const half = size / 2;
  return {
    x: Math.min(viewport.width - half, Math.max(half, seat.x)),
    y: Math.min(viewport.height - half, Math.max(half, seat.y)),
  };
}

/**
 * Whether a perch is somewhere she can actually sit: it has a size (not `display: none`), and her seat is on screen and,
 * unless it belongs to the navigation bar, clear of the bar and its fade (`navBottom`), so she is never half hidden behind it.
 * A perch inside a Panel's overlay only has to clear the bar (`barBottom`): the overlay sits above the fade.
 *
 * @param {PerchCandidate} perch
 * @param {number} size - Her sprite's size in px.
 * @param {{ width: number; height: number }} viewport
 * @param {number} navBottom - The bar's bottom edge plus its fade, in px from the top.
 * @param {number} [barBottom] - The bar's bottom edge alone (defaults to `navBottom`).
 * @returns {boolean}
 */
export function isPerchUsable(
  perch: PerchCandidate,
  size: number,
  viewport: { width: number; height: number },
  navBottom: number,
  barBottom: number = navBottom,
): boolean {
  const { box } = perch;
  if (box.width <= 0 || box.height <= 0) {
    return false;
  }
  const seat = seatOf(perch, size);
  if (seat.x < 0 || seat.x > viewport.width) {
    return false;
  }
  if (perch.inNav) {
    return true;
  }
  const top = perch.inOverlay ? barBottom : navBottom;
  return seat.y - size / 2 >= top && seat.y + size / 2 <= viewport.height;
}

/**
 * Picks where to fly next among the usable perches: any of them at random, except the one she is leaving (she never
 * lands twice in a row on the same spot, unless it is the only one). The logo weighs less than the rest, so she visits the
 * page and not only the bar.
 *
 * @param {PerchCandidate[]} usable - Perches that passed `isPerchUsable`.
 * @param {string | null} last - The perch she is on or came from.
 * @param {() => number} random - A source of numbers in [0, 1).
 * @returns {PerchCandidate | null} The choice, or null when there is none.
 */
export function pickPerch(usable: PerchCandidate[], last: string | null, random: () => number): PerchCandidate | null {
  const fresh = usable.filter((perch) => perch.name !== last);
  const pool = fresh.length > 0 ? fresh : usable;
  if (pool.length === 0) {
    return null;
  }
  const weights = pool.map((perch) => (perch.name === LOGO_PERCH ? 0.5 : 1));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = random() * total;
  for (let index = 0; index < pool.length; index += 1) {
    roll -= weights[index];
    if (roll < 0) {
      return pool[index];
    }
  }
  return pool[pool.length - 1];
}
