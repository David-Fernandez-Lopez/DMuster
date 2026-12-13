import {
  AWAY_MAX_MS,
  AWAY_MIN_MS,
  FOLLOW_CHANCE,
  FOLLOW_MAX_MS,
  FOLLOW_MIN_MS,
  HOVER_MAX_MS,
  HOVER_MIN_MS,
  PERCH_MAX_MS,
  PERCH_MIN_MS,
  WANDER_CHANCE,
  WANDER_MAX_MS,
  WANDER_MIN_MS,
} from "./fairyConfig";
import type { Point } from "./fairyPath";
import { LOGO_PERCH, PANEL_PERCH, pickPerch, type PerchCandidate } from "./perches";

/**
 * The fairy's mind (FA-01): what she does each time she is free to choose (a rest has ended, she has landed, the page
 * changed). Pure: everything she knows comes in `ctx` and chance comes from `random`, so the rules are tested in node and
 * the controller (`Fairy.tsx`) only measures, animates and calls back.
 */

/** What she knows when deciding. */
export interface FairyContext {
  /** Perches she can sit on right now (already filtered by `isPerchUsable`). */
  perches: PerchCandidate[];
  /** The perch she is on or has just left. */
  lastPerch: string | null;
  /** A mouse or trackpad (`(hover: hover) and (pointer: fine)`): only then does she follow the cursor. */
  finePointer: boolean;
  /** Where the cursor is, if it has moved over the page at all. */
  cursor: Point | null;
  /** `prefers-reduced-motion: reduce`: she never flies. */
  reducedMotion: boolean;
  /** A Panel or a dialog is open: she goes to the panel's header (FA-03), or the logo, and keeps still there. */
  modalOpen: boolean;
  viewport: { width: number; height: number };
  /**
   * She has an announcement to give (FA-02), and the perch she explains it on when that is on this screen (null: the
   * logo). With news she does not wander or chase: she goes there and waits to be pressed.
   */
  news?: { perch: string | null } | null;
}

/** What she decides to do. */
export type FairyIntent =
  /** Fly to a perch. */
  | { kind: "fly"; perch: PerchCandidate }
  /** Appear on a perch without flying (reduced motion). */
  | { kind: "settle"; perch: PerchCandidate }
  /** Stay where she is for a while (already on the logo while a modal is open, or waiting with news). */
  | { kind: "stay"; durationMs: number }
  /** Follow the cursor for a while. */
  | { kind: "follow"; durationMs: number }
  /** Wander freely over the screen for a while. */
  | { kind: "wander"; durationMs: number }
  /** No perch in sight: fly to an open spot and hover there for a while. */
  | { kind: "hover"; point: Point; durationMs: number }
  /** Nowhere to be (reduced motion and no logo on screen). */
  | { kind: "hide" };

/**
 * A random duration between two bounds.
 *
 * @param {number} min
 * @param {number} max
 * @param {number} random - A number in [0, 1).
 * @returns {number}
 */
function between(min: number, max: number, random: number): number {
  return min + random * (max - min);
}

/**
 * How long she rests on a perch before deciding again.
 *
 * @param {number} random - A number in [0, 1).
 * @returns {number} Milliseconds, between `PERCH_MIN_MS` and `PERCH_MAX_MS`.
 */
export function perchRestMs(random: number): number {
  return between(PERCH_MIN_MS, PERCH_MAX_MS, random);
}

/**
 * How long she stays away after being shooed.
 *
 * @param {number} random - A number in [0, 1).
 * @returns {number} Milliseconds, between `AWAY_MIN_MS` and `AWAY_MAX_MS`.
 */
export function awayMs(random: number): number {
  return between(AWAY_MIN_MS, AWAY_MAX_MS, random);
}

/**
 * Decides what she does next.
 *
 * - With reduced motion she only ever sits on the logo, appearing there without a flight.
 * - While a modal is open she flies to the panel's header (`PANEL_PERCH`, FA-03: she comments on what is done there), or
 *   to the logo when there is none (a dialog alone), and stays; she leaves the page behind alone.
 * - With news she goes to the news perch (or the logo, when it is not on this screen) and waits there.
 * - With a fine pointer that has moved, she sometimes (`FOLLOW_CHANCE`) follows the cursor for a while; never on touch.
 * - Sometimes (`WANDER_CHANCE`) she wanders freely for a while, so not every flight goes straight from one perch to the next.
 * - Otherwise she flies to another perch (`pickPerch`: never the same twice in a row), or, with none in sight, hovers in
 *   the open, somewhere in the middle of the screen below the bar.
 *
 * @param {FairyContext} ctx
 * @param {() => number} random - A source of numbers in [0, 1), `Math.random` in production.
 * @returns {FairyIntent}
 */
export function nextIntent(ctx: FairyContext, random: () => number): FairyIntent {
  const logo = ctx.perches.find((perch) => perch.name === LOGO_PERCH) ?? null;
  const newsPerch = ctx.news?.perch ? (ctx.perches.find((perch) => perch.name === ctx.news?.perch) ?? null) : null;

  if (ctx.reducedMotion) {
    const seat = newsPerch ?? logo;
    return seat ? { kind: "settle", perch: seat } : { kind: "hide" };
  }

  if (ctx.modalOpen) {
    const seat = ctx.perches.find((perch) => perch.name === PANEL_PERCH) ?? logo;
    if (seat && ctx.lastPerch !== seat.name) {
      return { kind: "fly", perch: seat };
    }
    return { kind: "stay", durationMs: perchRestMs(random()) };
  }

  if (ctx.news) {
    const seat = newsPerch ?? logo;
    if (seat && ctx.lastPerch !== seat.name) {
      return { kind: "fly", perch: seat };
    }
    return { kind: "stay", durationMs: perchRestMs(random()) };
  }

  if (ctx.finePointer && ctx.cursor && random() < FOLLOW_CHANCE) {
    return { kind: "follow", durationMs: between(FOLLOW_MIN_MS, FOLLOW_MAX_MS, random()) };
  }

  if (random() < WANDER_CHANCE) {
    return { kind: "wander", durationMs: between(WANDER_MIN_MS, WANDER_MAX_MS, random()) };
  }

  const perch = pickPerch(ctx.perches, ctx.lastPerch, random);
  if (perch) {
    return { kind: "fly", perch };
  }

  const { width, height } = ctx.viewport;
  return {
    kind: "hover",
    point: { x: width * (0.2 + random() * 0.6), y: height * (0.3 + random() * 0.5) },
    durationMs: between(HOVER_MIN_MS, HOVER_MAX_MS, random()),
  };
}
