import type { RuneName } from "@/lib/runes";

/**
 * The turn of the brand's hexagon (RW-14), shared by the ☰ button (`MenuToggleIcon`) and the desktop logo (`BrandMark`): one lap
 * every `TURN_SECONDS`, and each of the six runes for one sixth of it. A hexagon looks the same every 60°, so the rune changes
 * exactly when it is aligned again. The cycle starts and ends on dagaz, the rune of the logo.
 */
export const RUNE_CYCLE: readonly RuneName[] = ["dagaz", "fehu", "raidho", "kenaz", "gebo", "ingwaz"];

/** One lap of the hexagon. Must equal the `spin-hex` and `rune-cycle` durations in `globals.css`. */
export const TURN_SECONDS = 6;

/** How long each rune stays: one sixth of a lap (60°). */
export const STEP_SECONDS = TURN_SECONDS / RUNE_CYCLE.length;

/** The desktop logo's first lap comes this long after the page loads. */
export const FIRST_TURN_DELAY_MS = 4000;

/** The desktop logo rests between laps for a random time between these two. */
export const PAUSE_MIN_MS = 5000;
export const PAUSE_MAX_MS = 10000;

/**
 * How long the desktop logo waits before its next lap.
 *
 * @param {number} random - A number in [0, 1), `Math.random()` in production.
 * @returns {number} Milliseconds, between `PAUSE_MIN_MS` and `PAUSE_MAX_MS`.
 */
export function pauseMs(random: number): number {
  return PAUSE_MIN_MS + random * (PAUSE_MAX_MS - PAUSE_MIN_MS);
}
