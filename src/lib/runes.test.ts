import { RUNES, RUNE_NAMES } from "./runes";

// RW-09 · the rune repertoire: only the 18 allowed Elder Futhark runes, none of the four that are
// left out for their well-known political use.

const ALLOWED = [
  "fehu", "uruz", "ansuz", "raidho", "kenaz", "gebo", "wunjo", "hagalaz", "naudiz",
  "isa", "jera", "perthro", "ehwaz", "mannaz", "laguz", "ingwaz", "dagaz", "berkano",
];
const EXCLUDED = ["sowilo", "othala", "algiz", "tiwaz"];

describe("the rune repertoire", () => {
  it("is exactly the 18 allowed runes", () => {
    expect([...RUNE_NAMES].sort()).toEqual([...ALLOWED].sort());
  });

  it("leaves out sowilo, othala, algiz and tiwaz", () => {
    for (const name of EXCLUDED) expect(Object.keys(RUNES)).not.toContain(name);
  });

  it("gives every rune a drawable path on the 10 × 16 grid", () => {
    for (const [name, path] of Object.entries(RUNES)) {
      expect({ name, ok: /^M[\d.]+[ \d.MLVHZ]+$/.test(path) }).toEqual({ name, ok: true });
      const numbers = (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      expect(Math.max(...numbers)).toBeLessThanOrEqual(16);
      expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
    }
  });
});
