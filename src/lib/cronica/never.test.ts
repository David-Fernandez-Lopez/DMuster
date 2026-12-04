import { readFileSync } from "node:fs";
import path from "node:path";

import { SAMPLE_CAMPAIGNS, SAMPLE_GROUP, SAMPLE_HOLIDAYS, SAMPLE_PLAYERS } from "./__fixtures__/samplePlayers";

// CR-10 · «Nunca aparece»: reliability, days with a No, who caused cancellations,
// forced sessions, nothing that points at someone, nor a ranking. The view-model
// and the texts are scanned for them, in every sample player and both languages.

/** Words that would mean one of the forbidden things, as a key or as a text. */
const FORBIDDEN = /fiabilid|reliab|cancel|forzad|forced|ranking|ausent|absent|plant[óo]n|no[- ]?show|cause/i;

/**
 * Every key of a nested object, joined by dots.
 *
 * @param {unknown} value - The value to walk.
 * @param {string} [prefix] - Path so far.
 * @returns {string[]} The key paths.
 */
function keyPaths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => keyPaths(item, prefix));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) => [`${prefix}${key}`, ...keyPaths(inner, `${prefix}${key}.`)]);
  }
  return [];
}

describe("what the chronicle never shows", () => {
  it("has no field about reliability, No answers, cancellations or forced sessions", () => {
    for (const [variant, player] of Object.entries(SAMPLE_PLAYERS)) {
      const paths = keyPaths({ player, group: SAMPLE_GROUP, campaigns: SAMPLE_CAMPAIGNS, holidays: SAMPLE_HOLIDAYS });
      expect({ variant, forbidden: paths.filter((p) => FORBIDDEN.test(p)) }).toEqual({ variant, forbidden: [] });
    }
  });

  it("never marks a day as a No: the year map holds only played games", () => {
    for (const player of Object.values(SAMPLE_PLAYERS)) {
      expect(Object.values(player.dates).every((n) => n === 1 || n === 2)).toBe(true);
    }
  });

  it("has no text about any of it, in Spanish or English", () => {
    for (const lang of ["es", "en"]) {
      const file = path.join(__dirname, `../../i18n/locales/${lang}.json`);
      const cronica = JSON.stringify(JSON.parse(readFileSync(file, "utf8")).cronica);
      const hits = cronica.match(new RegExp(FORBIDDEN, "gi")) ?? [];
      expect({ lang, hits }).toEqual({ lang, hits: [] });
    }
  });
});
