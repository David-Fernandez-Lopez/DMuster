import { readFileSync } from "node:fs";
import { join } from "node:path";

import { contrastRatio } from "@/lib/colorScience";

import { FLAP_POSES, REST_POSE, SPRITE_GRID, frameCells, parseArt, spriteFrames, toRuns } from "./sprite";

// FA-01 · the pixel art: every pose fits the grid, is outlined all round, is drawn with merged runs, and her colours
// stand out on both grounds.

const CSS = readFileSync(join(__dirname, "../../app/globals.css"), "utf8");

describe("the sprite", () => {
  it("flaps up, level, down, level and rests level", () => {
    expect([...FLAP_POSES]).toEqual(["up", "level", "down", "level"]);
    expect(REST_POSE).toBe("level");
  });

  it("refuses malformed art", () => {
    expect(() => parseArt(["...."])).toThrow(/rows/);
    expect(() => parseArt(Array(SPRITE_GRID).fill("x".repeat(SPRITE_GRID)))).toThrow(/Unknown pixel/);
  });

  it.each(["up", "level", "down"] as const)("outlines the %s pose all round, inside the grid", (pose) => {
    const cells = frameCells(pose);
    expect(cells).toHaveLength(SPRITE_GRID);
    for (let y = 0; y < SPRITE_GRID; y += 1) {
      for (let x = 0; x < SPRITE_GRID; x += 1) {
        const kind = cells[y][x];
        if (!kind || kind === "line") continue;
        // Every coloured pixel has a neighbour that is coloured or outline, never the bare edge of the grid.
        for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          expect(nx >= 0 && ny >= 0 && nx < SPRITE_GRID && ny < SPRITE_GRID).toBe(true);
          expect(cells[ny][nx]).not.toBeNull();
        }
      }
    }
  });

  it("has wings on both sides, mirrored", () => {
    const cells = frameCells("level");
    for (let y = 0; y < SPRITE_GRID; y += 1) {
      for (let x = 0; x < SPRITE_GRID; x += 1) {
        if (cells[y][x] === "wing") expect(cells[y][SPRITE_GRID - 1 - x]).toBe("wing");
      }
    }
  });

  it("draws the same pixels with merged runs", () => {
    const cells = frameCells("up");
    const painted = cells.flat().filter(Boolean).length;
    const runs = toRuns(cells);
    expect(runs.reduce((sum, run) => sum + run.width, 0)).toBe(painted);
    expect(runs.length).toBeLessThan(painted);
    for (const frame of Object.values(spriteFrames())) {
      for (const run of frame) expect(run.x + run.width).toBeLessThanOrEqual(SPRITE_GRID);
    }
  });
});

/**
 * Reads a `--color-fairy-*` token's light and dark values from `:root`.
 *
 * @param {string} name - The token without its prefix (`core`, `line`…).
 * @returns {[string, string]}
 */
function token(name: string): [string, string] {
  const match = CSS.match(new RegExp(`--color-fairy-${name}:\\s*light-dark\\((#[0-9a-f]{6}),\\s*(#[0-9a-f]{6})\\)`));
  if (!match) throw new Error(`--color-fairy-${name} not found`);
  return [match[1], match[2]];
}

describe("her colours", () => {
  // Pergamino's cards and page, Bosque's ground and cards.
  const PERGAMINO = ["#f8f3ea", "#f2ece0"];
  const BOSQUE = ["#12201a", "#1c2c24"];

  it("outline her on Pergamino", () => {
    for (const ground of PERGAMINO) expect(contrastRatio(token("line")[0], ground)).toBeGreaterThanOrEqual(4.5);
  });

  it("light her up on Bosque", () => {
    for (const ground of BOSQUE) {
      expect(contrastRatio(token("core")[1], ground)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(token("wing")[1], ground)).toBeGreaterThanOrEqual(7);
    }
  });
});
