import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  FIRST_TURN_DELAY_MS,
  PAUSE_MAX_MS,
  PAUSE_MIN_MS,
  RUNE_CYCLE,
  STEP_SECONDS,
  TURN_SECONDS,
  pauseMs,
} from "./brandMark";
import { RUNES } from "./runes";

// RW-14 · the hexagon's turn: six allowed runes, one per 60°, the same 6 s in the spin and the cycle, nothing moving under
// reduced motion, and a random rest of 5–10 s between the desktop logo's laps.

const CSS = readFileSync(join(__dirname, "../app/globals.css"), "utf8");
const NAV = join(__dirname, "../components/nav");

describe("the rune cycle", () => {
  it("is dagaz → fehu → raidho → kenaz → gebo → ingwaz, starting on the logo's rune", () => {
    expect([...RUNE_CYCLE]).toEqual(["dagaz", "fehu", "raidho", "kenaz", "gebo", "ingwaz"]);
    for (const name of RUNE_CYCLE) expect(RUNES[name]).toBeTruthy();
  });

  it("changes every 60°: a sixth of the lap", () => {
    expect(STEP_SECONDS * RUNE_CYCLE.length).toBe(TURN_SECONDS);
    expect(STEP_SECONDS).toBe(1);
  });

  it("spins and cycles for the same 6 s, in the button and in the logo", () => {
    expect(TURN_SECONDS).toBe(6);
    expect(CSS).toMatch(/\.rune-step\.is-cycling\s*\{\s*animation: rune-cycle 6s linear infinite backwards;/);
    expect(CSS).toMatch(/\.rune-step\.is-cycling-once\s*\{\s*animation: rune-cycle 6s linear 1 backwards;/);
    expect(readFileSync(join(NAV, "MenuToggleIcon.tsx"), "utf8")).toContain("animate-[spin-hex_6s_linear_infinite]");
    expect(readFileSync(join(NAV, "BrandMark.tsx"), "utf8")).toContain("animate-[spin-hex_6s_linear_1]");
  });
});

describe("reduced motion", () => {
  it("only animates the runes under prefers-reduced-motion: no-preference, so dagaz stays", () => {
    const outside = CSS.replace(/@media \(prefers-reduced-motion: no-preference\)\s*\{[^@]*?\n\}\n/g, "");
    expect(outside).not.toMatch(/animation: rune-cycle/);
    expect(CSS).toMatch(/\.rune-step\.is-first\s*\{\s*opacity: 1;/);
  });

  it("never lets the spin run without motion-safe", () => {
    for (const file of ["MenuToggleIcon.tsx", "BrandMark.tsx"]) {
      expect(readFileSync(join(NAV, file), "utf8")).toMatch(/motion-safe:animate-\[spin-hex_6s/);
    }
  });
});

describe("the desktop logo's rhythm", () => {
  it("rests between 5 and 10 s, whatever the dice say", () => {
    expect(pauseMs(0)).toBe(PAUSE_MIN_MS);
    expect(pauseMs(0.5)).toBe(7500);
    expect(pauseMs(0.999999)).toBeLessThan(PAUSE_MAX_MS);
    for (let i = 0; i < 200; i += 1) {
      const ms = pauseMs(Math.random());
      expect(ms).toBeGreaterThanOrEqual(5000);
      expect(ms).toBeLessThanOrEqual(10000);
    }
  });

  it("gives its first lap about 4 s after load", () => {
    expect(FIRST_TURN_DELAY_MS).toBe(4000);
  });

  it("puts a lap off while the tab is hidden instead of piling laps up", () => {
    const source = readFileSync(join(NAV, "BrandMark.tsx"), "utf8");
    expect(source).toContain('document.visibilityState !== "visible"');
    expect(source).toMatch(/schedule\(ms\);\s*return;/);
  });
});
