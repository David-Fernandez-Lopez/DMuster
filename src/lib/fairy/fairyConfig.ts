/**
 * The companion fairy's tuning (FA-01): every speed, duration and chance her behaviour uses, in one place so `/dev/fairy`
 * and the tests read the same numbers the screens do.
 */

/** Cruising speed of an ordinary flight between two perches, in px per second. */
export const FLIGHT_SPEED_PX_S = 220;

/** Speed when she is shooed away: a dash for the edge. */
export const SHOO_SPEED_PX_S = 900;

/** Shortest and longest flight, whatever the distance, in ms. */
export const FLIGHT_MIN_MS = 900;
export const FLIGHT_MAX_MS = 4500;

/** How long she rests on a perch before deciding again, in ms. */
export const PERCH_MIN_MS = 8000;
export const PERCH_MAX_MS = 25000;

/** How long she hovers in the open (no perch in sight) before deciding again, in ms. */
export const HOVER_MIN_MS = 2500;
export const HOVER_MAX_MS = 5000;

/** The chance that a decision, with a fine pointer, is to follow the cursor for a while. */
export const FOLLOW_CHANCE = 0.25;

/** How long she follows the cursor, in ms. */
export const FOLLOW_MIN_MS = 4000;
export const FOLLOW_MAX_MS = 8000;

/** The chance that a decision (after the cursor's turn) is to wander freely for a while, on any device. */
export const WANDER_CHANCE = 0.3;

/** How long she wanders, in ms. */
export const WANDER_MIN_MS = 6000;
export const WANDER_MAX_MS = 14000;

/**
 * Wandering steers by heading, never by axis: she flies forward and turns. Her speed (px/s) is drawn between these bounds
 * and swells and eases by up to `WANDER_SPEED_SWING` of itself.
 */
export const WANDER_SPEED_MIN_PX_S = 110;
export const WANDER_SPEED_MAX_PX_S = 170;
export const WANDER_SPEED_SWING = 0.3;

/**
 * How she turns (rad/s): a slow wave that draws long arcs and the odd loop, plus a quicker, smaller one that adds a sway.
 * Each wave's amplitude and frequency are drawn between these bounds; both average zero, so she meanders, never circles.
 */
export const WANDER_SLOW_TURN = { ampMin: 0.6, ampMax: 1.3, freqMin: 0.05, freqMax: 0.12 } as const;
export const WANDER_QUICK_TURN = { ampMin: 0.3, ampMax: 0.7, freqMin: 0.2, freqMax: 0.4 } as const;

/** Within this distance of the free area's edge (px) she starts turning back towards its middle, harder the closer she gets. */
export const WANDER_EDGE_MARGIN_PX = 140;
export const WANDER_EDGE_STEER = 3;

/** While following she keeps this far from the cursor, never right under it, in px. */
export const FOLLOW_OFFSET_PX = 40;

/** Spring of the chase: stiffness (1/s²) and damping (1/s). Slightly under-damped, so she overshoots a little. */
export const FOLLOW_STIFFNESS = 18;
export const FOLLOW_DAMPING = 7;

/** How long she stays away after being shooed, in ms. */
export const AWAY_MIN_MS = 2 * 60 * 1000;
export const AWAY_MAX_MS = 4 * 60 * 1000;

/** The first visit comes this long after the page loads, in ms. */
export const FIRST_FLIGHT_DELAY_MS = 3000;

/** Size of the sprite box: 16 art pixels at 3 screen pixels each on a desktop, 2 on a phone. */
export const SPRITE_PX_DESKTOP = 48;
export const SPRITE_PX_PHONE = 32;

/** How much the path sways sideways (fraction of the flight's length, capped in px) and how many sways a flight makes per 100 px. */
export const WOBBLE_RATIO = 0.06;
export const WOBBLE_MAX_PX = 18;
export const WOBBLE_WAVES_PER_100PX = 0.2;

/** How far the control points of a flight's curve may stray from the straight line (fraction of its length). */
export const CURVE_SPREAD = 0.45;

/** Her lap of honour (FA-03): a loop of this radius, in this long. */
export const LAP_RADIUS_PX = 34;
export const LAP_MS = 1400;
