/**
 * The fairy's pixel art (FA-01): a 16 × 16 grid drawn as `<rect>`s. She is an original design, a little will-o'-the-wisp:
 * a round light with a flame's tail and two pairs of wings, flapped in three poses (up, level, down). The art is written
 * here as text so it can be read and changed by eye, and turned into rectangles (one per horizontal run of a colour, so a
 * frame is a few dozen elements) with an outline traced around it automatically.
 *
 * Legend: `.` empty, `h` highlight, `c` core, `r` rim, `w` wing. The outline (`l`) is computed, never written.
 */

export const SPRITE_GRID = 16;

export type PixelKind = "light" | "core" | "rim" | "wing" | "line";

/** One horizontal run of pixels of a colour. */
export interface PixelRun {
  x: number;
  y: number;
  width: number;
  kind: PixelKind;
}

const KIND_OF: Record<string, PixelKind | undefined> = { h: "light", c: "core", r: "rim", w: "wing" };

/** The body: the light and its tail. Symmetric but for the tail, which curls to one side like a flame. */
const BODY = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "......rrrr......",
  ".....rhhccr.....",
  ".....rhcccr.....",
  ".....rccccr.....",
  "......rccr......",
  ".......rr.......",
  "........r.......",
  "................",
  "................",
  "................",
  "................",
];

/** The right-hand wings of each pose; the left ones are their mirror image. */
const WINGS: Record<"up" | "level" | "down", string[]> = {
  up: [
    "................",
    "............ww..",
    "...........wwww.",
    "...........wwww.",
    "...........www..",
    "..........ww....",
    "................",
    "................",
    "................",
    "..........ww....",
    "...........ww...",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  level: [
    "................",
    "................",
    "................",
    "................",
    "............ww..",
    "..........wwwww.",
    "...........wwww.",
    "...........ww...",
    "................",
    "..........www...",
    "...........ww...",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
  down: [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "...........ww...",
    "...........wwww.",
    "...........wwww.",
    "..........www...",
    "............ww..",
    "................",
    "................",
    "................",
    "................",
    "................",
  ],
};

/** The order of the flap: up, level, down, level, and again. The level pose is also the one shown still. */
export const FLAP_POSES = ["up", "level", "down", "level"] as const;
export type FlapPose = (typeof FLAP_POSES)[number];
export const REST_POSE: FlapPose = "level";

type Cells = (PixelKind | null)[][];

/**
 * Reads art rows into a grid of cells.
 *
 * @param {string[]} rows - `SPRITE_GRID` rows of `SPRITE_GRID` characters.
 * @returns {Cells}
 * @throws {Error} When a row has the wrong length or an unknown character.
 */
export function parseArt(rows: string[]): Cells {
  if (rows.length !== SPRITE_GRID) {
    throw new Error(`[FAIRY/SPRITE] Art must have ${SPRITE_GRID} rows, got ${rows.length}.`);
  }
  return rows.map((row, y) => {
    if (row.length !== SPRITE_GRID) {
      throw new Error(`[FAIRY/SPRITE] Row ${y} must have ${SPRITE_GRID} characters, got ${row.length}.`);
    }
    return [...row].map((char) => {
      if (char === ".") return null;
      const kind = KIND_OF[char];
      if (!kind) throw new Error(`[FAIRY/SPRITE] Unknown pixel "${char}" in row ${y}.`);
      return kind;
    });
  });
}

/**
 * The full frame of a pose: the body over the wings (right ones as drawn, left ones mirrored), and a one-pixel outline
 * around everything (its four neighbours: the crisp edge of pixel art). The outline keeps her visible on the pale cards of
 * Pergamino; in Bosque its dark brown melts into the ground and the light does the work.
 *
 * @param {FlapPose} pose
 * @returns {Cells}
 */
export function frameCells(pose: FlapPose): Cells {
  const body = parseArt(BODY);
  const wings = parseArt(WINGS[pose]);
  const cells: Cells = body.map((row, y) =>
    row.map((kind, x) => kind ?? wings[y][x] ?? wings[y][SPRITE_GRID - 1 - x] ?? null),
  );
  const filled = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < SPRITE_GRID && y < SPRITE_GRID && cells[y][x] !== null && cells[y][x] !== "line";
  return cells.map((row, y) =>
    row.map((kind, x) => {
      if (kind) return kind;
      return filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1) ? "line" : null;
    }),
  );
}

/**
 * Merges a grid into horizontal runs, one `<rect>` each.
 *
 * @param {Cells} cells
 * @returns {PixelRun[]}
 */
export function toRuns(cells: Cells): PixelRun[] {
  const runs: PixelRun[] = [];
  cells.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const kind = row[x];
      if (!kind) {
        x += 1;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === kind) end += 1;
      runs.push({ x, y, width: end - x, kind });
      x = end;
    }
  });
  return runs;
}

/**
 * The rectangles of every distinct pose, ready to draw.
 *
 * @returns {Record<"up" | "level" | "down", PixelRun[]>}
 */
export function spriteFrames(): Record<"up" | "level" | "down", PixelRun[]> {
  return { up: toRuns(frameCells("up")), level: toRuns(frameCells("level")), down: toRuns(frameCells("down")) };
}
