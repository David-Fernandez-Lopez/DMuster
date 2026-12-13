import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  pickQuip,
  quipAction,
  quipDurationMs,
  quipKey,
  QUIP_ACTIONS,
  QUIP_EVENTS,
  QUIP_LINE_ACTIONS,
  QUIP_LINE_COUNTS,
  QUIP_MAX_CHARS,
} from "./quips";

const LOCALES = ["es", "en"].map((lang) => ({
  lang,
  quips: JSON.parse(readFileSync(join(__dirname, `../../i18n/locales/${lang}.json`), "utf8")).fairy.quips as Record<
    string,
    Record<string, string>
  >,
}));

/** The parameters each event may use (the table in NAT.md). */
const ALLOWED_PARAMS: Record<string, string[]> = {
  sessionConfirmed: [],
  sessionForced: [],
  sessionCancelled: [],
  rollCritical: ["name", "skill"],
  rollFumble: ["name", "skill"],
  characterCreated: ["name"],
  characterRetired: ["name", "newName"],
  characterFallen: ["name", "newName"],
};

describe("Nat's remarks (FA-03)", () => {
  describe("the lines", () => {
    it.each(LOCALES)("has 3 or 4 lines per event in $lang, as many as the catalogue says", ({ quips }) => {
      expect(Object.keys(quips).sort()).toEqual([...QUIP_EVENTS].sort());
      for (const event of QUIP_EVENTS) {
        expect([3, 4]).toContain(QUIP_LINE_COUNTS[event]);
        const keys = Object.keys(quips[event]);
        expect(keys).toEqual(Array.from({ length: QUIP_LINE_COUNTS[event] }, (_, index) => String(index + 1)));
      }
    });

    it.each(LOCALES)("keeps every line in $lang short, with only its event's parameters and no emoji", ({ quips }) => {
      for (const event of QUIP_EVENTS) {
        for (const line of Object.values(quips[event])) {
          expect(line.length).toBeLessThanOrEqual(QUIP_MAX_CHARS);
          expect(line.trim()).toBe(line);
          const params = [...line.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
          for (const param of params) expect(ALLOWED_PARAMS[event]).toContain(param);
          expect(line).not.toMatch(/\p{Extended_Pictographic}/u);
          expect(line).not.toMatch(/\bNat\b/);
        }
      }
    });

    it("builds the key of a line", () => {
      expect(quipKey("rollCritical", 0)).toBe("fairy.quips.rollCritical.1");
    });
  });

  describe("actions", () => {
    it("only points at lines that exist, with a known action", () => {
      for (const [event, lines] of Object.entries(QUIP_LINE_ACTIONS)) {
        expect(QUIP_EVENTS).toContain(event);
        for (const [index, action] of Object.entries(lines ?? {})) {
          expect(Number(index)).toBeLessThan(QUIP_LINE_COUNTS[event as keyof typeof QUIP_LINE_COUNTS]);
          expect(QUIP_ACTIONS).toContain(action);
        }
      }
    });

    it("does the lap of honour on the line that announces it, in both languages", () => {
      expect(quipAction("rollCritical", 3)).toBe("lap");
      for (const { quips } of LOCALES) {
        expect(quips.rollCritical["4"]).toMatch(/vuelta de honor|lap of honour/);
        expect(quips.rollCritical["2"]).toMatch(/brilla|shines/);
        expect(quips.characterFallen["3"]).toMatch(/minuto de silencio|moment of silence/);
      }
      expect(quipAction("rollCritical", 0)).toBeNull();
      expect(quipAction("sessionConfirmed", 0)).toBeNull();
    });
  });

  describe("pickQuip", () => {
    it("never says the same line twice in a row", () => {
      for (let last = 0; last < 4; last++) {
        for (let step = 0; step < 100; step++) {
          const index = pickQuip(4, last, step / 100);
          expect(index).not.toBe(last);
          expect(index).toBeGreaterThanOrEqual(0);
          expect(index).toBeLessThan(4);
        }
      }
    });

    it("can say any other line", () => {
      const said = new Set(Array.from({ length: 30 }, (_, step) => pickQuip(4, 1, step / 30)));
      expect([...said].sort()).toEqual([0, 2, 3]);
    });

    it("picks any line the first time", () => {
      const said = new Set(Array.from({ length: 30 }, (_, step) => pickQuip(3, null, step / 30)));
      expect([...said].sort()).toEqual([0, 1, 2]);
    });

    it("repeats when there is only one line", () => {
      expect(pickQuip(1, 0, 0.5)).toBe(0);
    });
  });

  describe("quipDurationMs", () => {
    it("lasts from 3.5 s, longer for longer lines, never past 8 s", () => {
      expect(quipDurationMs("")).toBe(3500);
      expect(quipDurationMs("x".repeat(40))).toBeGreaterThan(quipDurationMs("x".repeat(10)));
      expect(quipDurationMs("x".repeat(QUIP_MAX_CHARS))).toBeLessThanOrEqual(8000);
      expect(quipDurationMs("x".repeat(1000))).toBe(8000);
    });
  });
});
