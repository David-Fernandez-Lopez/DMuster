import { FLIGHT_MAX_MS, FLIGHT_MIN_MS, FOLLOW_OFFSET_PX, WOBBLE_MAX_PX } from "./fairyConfig";
import {
  distance,
  easeInOut,
  flightDurationMs,
  followStep,
  followTarget,
  makeFlight,
  nearestExit,
  positionAt,
  randomEntry,
  makeWander,
  wanderStep,
  type Motion,
  type WanderState,
} from "./fairyPath";

// FA-01 · the flight maths: she leaves and lands on the exact points, the sway stays bounded, flights are neither a blink
// nor a drag, and the chase spring settles near the cursor without covering it.

/** A deterministic source of numbers in [0, 1). */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

describe("a flight", () => {
  const from = { x: 40, y: 500 };
  const to = { x: 900, y: 120 };

  it("starts and ends on the exact points", () => {
    for (let seed = 1; seed < 50; seed += 1) {
      const path = makeFlight(from, to, seeded(seed));
      expect(positionAt(path, 0).point.x).toBeCloseTo(from.x, 6);
      expect(positionAt(path, 0).point.y).toBeCloseTo(from.y, 6);
      expect(positionAt(path, 1).point.x).toBeCloseTo(to.x, 6);
      expect(positionAt(path, 1).point.y).toBeCloseTo(to.y, 6);
    }
  });

  it("sways no more than the cap, and never far from its curve's hull", () => {
    const path = makeFlight(from, to, seeded(7));
    expect(path.wobble).toBeLessThanOrEqual(WOBBLE_MAX_PX);
    const xs = [path.from.x, path.c1.x, path.c2.x, path.to.x];
    const ys = [path.from.y, path.c1.y, path.c2.y, path.to.y];
    for (let i = 0; i <= 100; i += 1) {
      const { point } = positionAt(path, i / 100);
      expect(point.x).toBeGreaterThanOrEqual(Math.min(...xs) - WOBBLE_MAX_PX);
      expect(point.x).toBeLessThanOrEqual(Math.max(...xs) + WOBBLE_MAX_PX);
      expect(point.y).toBeGreaterThanOrEqual(Math.min(...ys) - WOBBLE_MAX_PX);
      expect(point.y).toBeLessThanOrEqual(Math.max(...ys) + WOBBLE_MAX_PX);
    }
  });

  it("heads the way it goes", () => {
    const right = makeFlight({ x: 0, y: 0 }, { x: 500, y: 0 }, () => 0.5);
    expect(positionAt(right, 0.5).heading).toBe(1);
    const left = makeFlight({ x: 500, y: 0 }, { x: 0, y: 0 }, () => 0.5);
    expect(positionAt(left, 0.5).heading).toBe(-1);
  });

  it("copes with going nowhere", () => {
    const path = makeFlight({ x: 10, y: 10 }, { x: 10, y: 10 }, Math.random);
    expect(positionAt(path, 0.5)).toEqual({ point: { x: 10, y: 10 }, heading: 0 });
  });

  it("eases in and out", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 6);
    expect(easeInOut(0.1)).toBeLessThan(0.1);
    expect(easeInOut(-1)).toBe(0);
    expect(easeInOut(2)).toBe(1);
  });

  it("lasts between the bounds whatever the distance", () => {
    expect(flightDurationMs({ x: 0, y: 0 }, { x: 1, y: 0 }, 220)).toBe(FLIGHT_MIN_MS);
    expect(flightDurationMs({ x: 0, y: 0 }, { x: 99999, y: 0 }, 220)).toBe(FLIGHT_MAX_MS);
    expect(flightDurationMs({ x: 0, y: 0 }, { x: 440, y: 0 }, 220)).toBe(2000);
  });
});

describe("following the cursor", () => {
  it("aims beside and above the cursor, on the side she is on", () => {
    const cursor = { x: 500, y: 400 };
    expect(followTarget(cursor, { x: 100, y: 400 }).x).toBe(500 - FOLLOW_OFFSET_PX);
    expect(followTarget(cursor, { x: 900, y: 400 }).x).toBe(500 + FOLLOW_OFFSET_PX);
    expect(followTarget(cursor, { x: 100, y: 400 }).y).toBeLessThan(cursor.y);
  });

  it("settles on the target", () => {
    const target = { x: 300, y: 200 };
    let motion: Motion = { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 } };
    for (let i = 0; i < 300; i += 1) motion = followStep(motion, target, 1 / 60);
    expect(distance(motion.pos, target)).toBeLessThan(1);
  });

  it("is not flung by a late frame", () => {
    const target = { x: 1000, y: 0 };
    const start: Motion = { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 } };
    expect(followStep(start, target, 5)).toEqual(followStep(start, target, 0.05));
  });
});

describe("entering and leaving", () => {
  const viewport = { width: 1000, height: 800 };

  it("leaves by the nearest edge, fully out of sight", () => {
    expect(nearestExit({ x: 30, y: 400 }, viewport, 48)).toEqual({ x: -48, y: 400 });
    expect(nearestExit({ x: 980, y: 400 }, viewport, 48)).toEqual({ x: 1048, y: 400 });
    expect(nearestExit({ x: 500, y: 790 }, viewport, 48)).toEqual({ x: 500, y: 848 });
  });

  it("enters from outside, never from the top (behind the bar)", () => {
    const random = seeded(3);
    for (let i = 0; i < 100; i += 1) {
      const point = randomEntry(viewport, 48, random);
      const outside = point.x < 0 || point.x > viewport.width || point.y > viewport.height;
      expect(outside).toBe(true);
      expect(point.y).toBeGreaterThan(0);
    }
  });
});

describe("wandering", () => {
  const area = { left: 48, top: 132, right: 1232, bottom: 752 };

  /**
   * Flies a wander for a while at 60 frames a second.
   *
   * @param {number} seed
   * @param {WanderState} start
   * @param {number} seconds
   * @returns {WanderState[]} Every frame.
   */
  function fly(seed: number, start: WanderState, seconds: number): WanderState[] {
    const wander = makeWander(seeded(seed));
    const frames = [start];
    for (let i = 0; i < seconds * 60; i += 1) frames.push(wanderStep(wander, frames[frames.length - 1], 1 / 60, area));
    return frames;
  }

  const middle: WanderState = { pos: { x: 640, y: 440 }, angle: 0, seconds: 0 };

  it("stays inside the free area", () => {
    for (let seed = 1; seed < 30; seed += 1) {
      for (const { pos } of fly(seed, middle, 60)) {
        expect(pos.x).toBeGreaterThanOrEqual(area.left);
        expect(pos.x).toBeLessThanOrEqual(area.right);
        expect(pos.y).toBeGreaterThanOrEqual(area.top);
        expect(pos.y).toBeLessThanOrEqual(area.bottom);
      }
    }
  });

  it("flies smoothly, at an unhurried pace", () => {
    const frames = fly(5, middle, 14);
    for (let i = 1; i < frames.length; i += 1) {
      expect(distance(frames[i - 1].pos, frames[i].pos)).toBeLessThan(250 / 60);
    }
  });

  it("turns gently, a little each frame", () => {
    const frames = fly(9, middle, 14);
    for (let i = 1; i < frames.length; i += 1) {
      const turn = Math.abs(frames[i].angle - frames[i - 1].angle);
      expect(Math.min(turn, 2 * Math.PI - turn)).toBeLessThan(0.1);
    }
  });

  it("roams in both directions, not to and fro on one line", () => {
    for (let seed = 1; seed < 30; seed += 1) {
      const frames = fly(seed, middle, 14);
      let across = 0;
      let down = 0;
      for (let i = 1; i < frames.length; i += 1) {
        across += Math.abs(frames[i].pos.x - frames[i - 1].pos.x);
        down += Math.abs(frames[i].pos.y - frames[i - 1].pos.y);
      }
      // Vertical travel is a real share of the whole, not a footnote to a horizontal swing.
      expect(down / (across + down)).toBeGreaterThan(0.15);
    }
  });

  it("flies in from outside the area instead of being snapped into it", () => {
    const logo: WanderState = { pos: { x: 200, y: 30 }, angle: Math.PI, seconds: 0 };
    const frames = fly(3, logo, 6);
    expect(distance(frames[0].pos, frames[1].pos)).toBeLessThan(5);
    expect(frames[frames.length - 1].pos.y).toBeGreaterThanOrEqual(area.top);
  });
});
