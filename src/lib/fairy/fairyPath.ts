import {
  CURVE_SPREAD,
  FLIGHT_MAX_MS,
  FLIGHT_MIN_MS,
  FOLLOW_DAMPING,
  FOLLOW_OFFSET_PX,
  FOLLOW_STIFFNESS,
  WANDER_EDGE_MARGIN_PX,
  WANDER_EDGE_STEER,
  WANDER_QUICK_TURN,
  WANDER_SLOW_TURN,
  WANDER_SPEED_MAX_PX_S,
  WANDER_SPEED_MIN_PX_S,
  WANDER_SPEED_SWING,
  WOBBLE_MAX_PX,
  WOBBLE_RATIO,
  WOBBLE_WAVES_PER_100PX,
} from "./fairyConfig";

/** A point on the screen, in CSS px from the viewport's top-left corner. */
export interface Point {
  x: number;
  y: number;
}

/** One flight: a cubic Bézier from `from` to `to`, swaying sideways as it goes. */
export interface FlightPath {
  from: Point;
  c1: Point;
  c2: Point;
  to: Point;
  /** Largest sideways sway, in px. Zero at both ends. */
  wobble: number;
  /** How many full sways the flight makes. */
  waves: number;
}

/**
 * Distance between two points.
 *
 * @param {Point} a
 * @param {Point} b
 * @returns {number} In px.
 */
export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Builds a flight between two points. The control points sit at a third and two thirds of the straight line, pushed
 * sideways by up to `CURVE_SPREAD` of its length (each in its own direction, so a flight may arc or snake), and the sway
 * grows with the length up to `WOBBLE_MAX_PX`.
 *
 * @param {Point} from - Where she takes off.
 * @param {Point} to - Where she lands.
 * @param {() => number} random - A source of numbers in [0, 1), `Math.random` in production.
 * @returns {FlightPath}
 */
export function makeFlight(from: Point, to: Point, random: () => number): FlightPath {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  // The unit normal of the straight line (zero for a flight that goes nowhere).
  const nx = length === 0 ? 0 : -dy / length;
  const ny = length === 0 ? 0 : dx / length;
  const push = () => (random() * 2 - 1) * CURVE_SPREAD * length;
  const p1 = push();
  const p2 = push();

  return {
    from,
    c1: { x: from.x + dx / 3 + nx * p1, y: from.y + dy / 3 + ny * p1 },
    c2: { x: from.x + (2 * dx) / 3 + nx * p2, y: from.y + (2 * dy) / 3 + ny * p2 },
    to,
    wobble: Math.min(WOBBLE_MAX_PX, length * WOBBLE_RATIO),
    waves: Math.max(1, Math.round((length / 100) * WOBBLE_WAVES_PER_100PX)),
  };
}

/**
 * The classic ease-in-out (smoothstep's cubic cousin): slow take-off, slow landing.
 *
 * @param {number} t - Progress in [0, 1].
 * @returns {number} Eased progress in [0, 1].
 */
export function easeInOut(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

/**
 * A point of a cubic Bézier and its tangent.
 *
 * @param {FlightPath} path
 * @param {number} t - Parameter in [0, 1].
 * @returns {{ point: Point; tangent: Point }}
 */
function bezier(path: FlightPath, t: number): { point: Point; tangent: Point } {
  const { from: p0, c1: p1, c2: p2, to: p3 } = path;
  const u = 1 - t;
  const point = {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
  const tangent = {
    x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
  };
  return { point, tangent };
}

/**
 * Where she is at a moment of a flight: on the curve, eased, plus the sideways sway. The sway is a sine whose amplitude
 * is shaped by `sin(πt)`, so it is exactly zero at take-off and landing: she leaves and lands on the exact points.
 *
 * @param {FlightPath} path
 * @param {number} progress - Elapsed fraction of the flight, in [0, 1].
 * @returns {{ point: Point; heading: number }} Position, and the horizontal sign of her direction (−1 left, 1 right, 0 none).
 */
export function positionAt(path: FlightPath, progress: number): { point: Point; heading: number } {
  const t = easeInOut(progress);
  const { point, tangent } = bezier(path, t);
  const speed = Math.hypot(tangent.x, tangent.y);
  if (speed === 0) {
    return { point, heading: 0 };
  }
  const sway = path.wobble * Math.sin(Math.PI * t) * Math.sin(2 * Math.PI * path.waves * t);
  return {
    point: { x: point.x + (-tangent.y / speed) * sway, y: point.y + (tangent.x / speed) * sway },
    heading: Math.sign(tangent.x),
  };
}

/**
 * How long a flight lasts at a speed, held between `FLIGHT_MIN_MS` and `FLIGHT_MAX_MS` (a short hop is not a blink, a
 * long crossing does not drag on).
 *
 * @param {Point} from
 * @param {Point} to
 * @param {number} speedPxS - Cruising speed in px/s.
 * @returns {number} Milliseconds.
 */
export function flightDurationMs(from: Point, to: Point, speedPxS: number): number {
  const raw = (distance(from, to) / speedPxS) * 1000;
  return Math.min(FLIGHT_MAX_MS, Math.max(FLIGHT_MIN_MS, raw));
}

/** Position and velocity of the chase spring. */
export interface Motion {
  pos: Point;
  vel: Point;
}

/**
 * Where she aims while following the cursor: `FOLLOW_OFFSET_PX` up and to the side she is already on, so she keeps
 * company to the pointer without ever covering what it points at.
 *
 * @param {Point} cursor - The pointer's position.
 * @param {Point} pos - Her current position.
 * @returns {Point}
 */
export function followTarget(cursor: Point, pos: Point): Point {
  const side = pos.x < cursor.x ? -1 : 1;
  return { x: cursor.x + side * FOLLOW_OFFSET_PX, y: cursor.y - FOLLOW_OFFSET_PX * 0.75 };
}

/**
 * One step of the damped spring that chases a target (semi-implicit Euler: stable at the frame rates a browser gives).
 * `dt` is capped at 50 ms so a frame that came late (a busy tab) does not fling her across the screen.
 *
 * @param {Motion} motion - Current position and velocity.
 * @param {Point} target - Where the spring pulls.
 * @param {number} dtSeconds - Time since the last step.
 * @returns {Motion} The next position and velocity.
 */
export function followStep(motion: Motion, target: Point, dtSeconds: number): Motion {
  const dt = Math.min(0.05, Math.max(0, dtSeconds));
  const ax = FOLLOW_STIFFNESS * (target.x - motion.pos.x) - FOLLOW_DAMPING * motion.vel.x;
  const ay = FOLLOW_STIFFNESS * (target.y - motion.pos.y) - FOLLOW_DAMPING * motion.vel.y;
  const vel = { x: motion.vel.x + ax * dt, y: motion.vel.y + ay * dt };
  return { pos: { x: motion.pos.x + vel.x * dt, y: motion.pos.y + vel.y * dt }, vel };
}

/**
 * The nearest point just outside the viewport, where she leaves when shooed (and enters from, on a return).
 *
 * @param {Point} pos - Her position.
 * @param {{ width: number; height: number }} viewport
 * @param {number} margin - How far past the edge, in px (her size, so she is fully gone).
 * @returns {Point}
 */
export function nearestExit(pos: Point, viewport: { width: number; height: number }, margin: number): Point {
  const options: { d: number; point: Point }[] = [
    { d: pos.x, point: { x: -margin, y: pos.y } },
    { d: viewport.width - pos.x, point: { x: viewport.width + margin, y: pos.y } },
    { d: pos.y, point: { x: pos.x, y: -margin } },
    { d: viewport.height - pos.y, point: { x: pos.x, y: viewport.height + margin } },
  ];
  return options.reduce((best, option) => (option.d < best.d ? option : best)).point;
}

/**
 * A point just outside a random edge of the viewport, where she enters on a visit.
 *
 * @param {{ width: number; height: number }} viewport
 * @param {number} margin - How far past the edge, in px.
 * @param {() => number} random - A source of numbers in [0, 1).
 * @returns {Point}
 */
export function randomEntry(viewport: { width: number; height: number }, margin: number, random: () => number): Point {
  const edge = Math.floor(random() * 3); // left, right or bottom: never from behind the navigation bar
  const along = random();
  if (edge === 0) return { x: -margin, y: viewport.height * (0.25 + along * 0.6) };
  if (edge === 1) return { x: viewport.width + margin, y: viewport.height * (0.25 + along * 0.6) };
  return { x: viewport.width * (0.1 + along * 0.8), y: viewport.height + margin };
}

/** A rectangle of the screen she may wander in, in px. */
export interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One sine: amplitude, frequency (Hz) and phase (radians). */
interface Wave {
  amp: number;
  freq: number;
  phase: number;
}

/** The character of one free flight, drawn at random once. */
export interface Wander {
  /** Cruising speed, px/s. */
  speed: number;
  /** How the speed swells and eases (amplitude as a fraction of `speed`). */
  swell: Wave;
  /** The two waves of her turning, rad/s. */
  turns: [Wave, Wave];
}

/** Where a free flight is: position, heading (radians, 0 = right, y grows downwards) and time since it began. */
export interface WanderState {
  pos: Point;
  angle: number;
  seconds: number;
}

/**
 * A random value between two bounds.
 *
 * @param {number} min
 * @param {number} max
 * @param {() => number} random
 * @returns {number}
 */
function draw(min: number, max: number, random: () => number): number {
  return min + random() * (max - min);
}

/**
 * Draws the character of a free flight: its speed, how it swells, and how she turns.
 *
 * @param {() => number} random - A source of numbers in [0, 1).
 * @returns {Wander}
 */
export function makeWander(random: () => number): Wander {
  const turn = (bounds: { ampMin: number; ampMax: number; freqMin: number; freqMax: number }): Wave => ({
    amp: draw(bounds.ampMin, bounds.ampMax, random),
    freq: draw(bounds.freqMin, bounds.freqMax, random),
    phase: random() * 2 * Math.PI,
  });
  return {
    speed: draw(WANDER_SPEED_MIN_PX_S, WANDER_SPEED_MAX_PX_S, random),
    swell: { amp: WANDER_SPEED_SWING, freq: draw(0.1, 0.2, random), phase: random() * 2 * Math.PI },
    turns: [turn(WANDER_SLOW_TURN), turn(WANDER_QUICK_TURN)],
  };
}

/**
 * The value of a sine at a moment.
 *
 * @param {Wave} wave
 * @param {number} seconds
 * @returns {number}
 */
function sine(wave: Wave, seconds: number): number {
  return wave.amp * Math.sin(2 * Math.PI * wave.freq * seconds + wave.phase);
}

/**
 * An angle brought into (−π, π].
 *
 * @param {number} angle
 * @returns {number}
 */
function wrapAngle(angle: number): number {
  const turned = angle % (2 * Math.PI);
  if (turned > Math.PI) return turned - 2 * Math.PI;
  if (turned <= -Math.PI) return turned + 2 * Math.PI;
  return turned;
}

/**
 * One step of a free flight, steered by heading like a bird rather than by axis: she turns by the sum of her two turning
 * waves (which average zero, so she meanders in arcs, S-bends and the odd loop instead of circling or going to and fro),
 * plus, within `WANDER_EDGE_MARGIN_PX` of the area's edge, a pull towards its middle that grows as she nears it; then she
 * flies forward at her swelling speed. `dt` is capped at 50 ms like the chase. Inside the area she is held there; when
 * she starts outside it (on the logo, in the bar) she is not snapped in but flies in, the pull at full strength.
 *
 * @param {Wander} wander
 * @param {WanderState} state
 * @param {number} dtSeconds - Time since the last step.
 * @param {Area} area - Where she may go.
 * @returns {WanderState}
 */
export function wanderStep(wander: Wander, state: WanderState, dtSeconds: number, area: Area): WanderState {
  const dt = Math.min(0.05, Math.max(0, dtSeconds));
  const seconds = state.seconds + dt;
  const { pos } = state;

  const margin = Math.min(WANDER_EDGE_MARGIN_PX, (area.right - area.left) / 3, (area.bottom - area.top) / 3);
  const nearest = Math.min(pos.x - area.left, area.right - pos.x, pos.y - area.top, area.bottom - pos.y);
  const pressure = margin > 0 ? Math.min(1, Math.max(0, 1 - nearest / margin)) : 1;
  const middle = { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 };
  const toMiddle = wrapAngle(Math.atan2(middle.y - pos.y, middle.x - pos.x) - state.angle);

  const turn = sine(wander.turns[0], seconds) + sine(wander.turns[1], seconds) + toMiddle * pressure * WANDER_EDGE_STEER;
  const angle = wrapAngle(state.angle + turn * dt);
  const speed = wander.speed * (1 + sine(wander.swell, seconds));
  const next = { x: pos.x + Math.cos(angle) * speed * dt, y: pos.y + Math.sin(angle) * speed * dt };

  const hold = (value: number, was: number, min: number, max: number) =>
    was >= min && was <= max ? Math.min(max, Math.max(min, value)) : value;
  return {
    pos: { x: hold(next.x, pos.x, area.left, area.right), y: hold(next.y, pos.y, area.top, area.bottom) },
    angle,
    seconds,
  };
}
