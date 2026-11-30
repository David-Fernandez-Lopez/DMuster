import { capitalize, joinList, monthName } from "./format";
import type { ArchetypeKey, CronicaI18n, CronicaPlayer, Gender } from "./types";

/** One cell of the year map: null = empty slot; `round` = a weekday holiday. */
export type HeatCell = { n: number; round: boolean } | null;

/** "Tu año de un vistazo": months from the player's arrival, with their cells and totals. */
export type HeatMap = {
  months: { label: string; total: number; record: boolean; cells: HeatCell[] }[];
  preJoin: boolean;
  recordWord: string;
  recordLine: string;
  aria: string;
};

/**
 * ISO-ish week number of a UTC timestamp, as the prototype counts it (weeks
 * starting on Monday), only used to break rows.
 *
 * @param {number} ms - UTC milliseconds.
 * @returns {number} A week counter.
 */
function isoWeek(ms: number): number {
  return Math.floor((ms / 864e5 + 3) / 7);
}

/**
 * Year map: only eligible days (Friday, Saturday, Sunday and holidays), one row
 * per week with four slots [weekday holiday, Fri, Sat, Sun], from the month the
 * player joined. The record month(s) are flagged.
 *
 * @param {CronicaPlayer} p - The player.
 * @param {{ i18n: CronicaI18n; year?: number; holidays: string[] }} options - Translation, year and the
 *   year's holidays ("YYYY-MM-DD", from the `Holiday` table).
 * @returns {HeatMap} The map.
 */
export function heatMap(p: CronicaPlayer, { i18n, year = 2026, holidays }: { i18n: CronicaI18n; year?: number; holidays: string[] }): HeatMap {
  const { t } = i18n;
  const holidaySet = new Set(holidays);
  const months: HeatMap["months"] = [];
  for (let month = p.joinMonth; month < 12; month += 1) {
    const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const weeks: HeatCell[][] = [];
    let lastWeek: number | null = null;
    let total = 0;
    for (let day = 1; day <= length; day += 1) {
      const ms = Date.UTC(year, month, day);
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const weekday = new Date(ms).getUTCDay();
      if (!(weekday === 5 || weekday === 6 || weekday === 0 || holidaySet.has(key))) continue;
      const n = p.dates[key] ?? 0;
      total += n;
      const week = isoWeek(ms);
      if (week !== lastWeek) {
        weeks.push([null, null, null, null]);
        lastWeek = week;
      }
      const slot = weekday === 5 ? 1 : weekday === 6 ? 2 : weekday === 0 ? 3 : 0;
      weeks[weeks.length - 1][slot] = { n, round: slot === 0 };
    }
    months.push({
      label: t(`cronica.monthShort.m${month}`),
      total,
      record: p.recordMonths.includes(month),
      cells: weeks.flat(),
    });
  }

  const tie = p.recordMonths.length > 1;
  const recordNames = capitalize(joinList(i18n, p.recordMonths.map((m) => monthName(i18n, m))));
  return {
    months,
    preJoin: p.joinMonth > 0,
    recordWord: recordNames,
    recordLine: t(tie ? "cronica.heatMap.recordLineTie" : "cronica.heatMap.recordLine", { count: p.recordN }),
    aria: t("cronica.heatMap.aria", { games: p.games, months: recordNames, count: p.recordN }),
  };
}

/**
 * "Los dados": counts, star and nemesis skills, and the line under them
 * ("2,1 críticos por pifia", or "Ganaron las pifias" when fumbles win).
 *
 * @param {CronicaPlayer} p - A player with rolls (`dice` not null).
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {{ crit: number; fum: number; star: string; nem: string; word: string }} The screen.
 */
export function diceScreen(p: CronicaPlayer, i18n: CronicaI18n) {
  const dice = p.dice!;
  const ratio = dice.fum ? Math.round((dice.crit / dice.fum) * 10) / 10 : 0;
  const formatted = new Intl.NumberFormat(i18n.locale, { maximumFractionDigits: 1, useGrouping: false }).format(ratio);
  return {
    crit: dice.crit,
    fum: dice.fum,
    star: dice.star,
    nem: dice.nem,
    word: ratio >= 1 ? i18n.t("cronica.dice.ratio", { ratio: formatted }) : i18n.t("cronica.dice.fumblesWon"),
  };
}

/** One square of the summary page; `lit` for the two highest figures. */
export type SummaryCell = { label: string; value: number; lit: boolean };

/**
 * The summary page: six squares, the two highest figures illuminated. Without
 * rolls, "Críticos" becomes the record month and its games.
 *
 * @param {CronicaPlayer} p - The player (with games).
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {SummaryCell[]} The six squares.
 */
export function summarySheet(p: CronicaPlayer, i18n: CronicaI18n): SummaryCell[] {
  const { t } = i18n;
  const raw: [string, number][] = [
    [t("cronica.summary.games"), p.games],
    [t("cronica.summary.hours"), p.hours],
    [t("cronica.summary.campaigns"), p.camps.length],
    [t("cronica.summary.streak"), p.streak],
    [t("cronica.summary.with", { name: p.mates[0] }), p.mateN],
    p.dice
      ? [t("cronica.summary.criticals"), p.dice.crit]
      : [t("cronica.summary.inMonth", { month: monthName(i18n, p.recordMonths[0]) }), p.recordN],
  ];
  const order = raw.map(([, value], index) => [value, index]).sort((a, b) => b[0] - a[0]);
  return raw.map(([label, value], index) => ({
    label,
    value,
    lit: order.findIndex((o) => o[1] === index) <= 1,
  }));
}

/**
 * Title of an archetype in the player's grammatical gender ("La Fiel" / "El Fiel").
 *
 * @param {ArchetypeKey} key - The archetype.
 * @param {Gender} gender - "f" or "m".
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {string} The title.
 */
export function archetypeTitle(key: ArchetypeKey, gender: Gender, i18n: CronicaI18n): string {
  return i18n.t(`cronica.archetype.${key}`, { context: gender === "f" ? "female" : "male" });
}
