import { addDays, isRegularPlayDay, isValidIsoDate } from "@/lib/date";

/** The longest range that can be added at once, both ends included (RW-25). */
export const MAX_RANGE_DAYS = 31;

/**
 * Every day from `from` to `to`, both included. Empty when either is not a real day, they are the wrong way round or the
 * range is longer than `MAX_RANGE_DAYS`.
 *
 * @param {string} from - First day, "YYYY-MM-DD".
 * @param {string} to - Last day, "YYYY-MM-DD".
 * @returns {string[]}
 */
export function daysIn(from: string, to: string): string[] {
  if (!isValidIsoDate(from) || !isValidIsoDate(to) || from > to || to > addDays(from, MAX_RANGE_DAYS - 1)) return [];
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

/**
 * The days of a range that can be stored as holidays: Monday to Thursday, since Friday to Sunday are always playable.
 *
 * @param {string} from - First day.
 * @param {string} to - Last day.
 * @returns {string[]}
 */
export function weekdaysIn(from: string, to: string): string[] {
  return daysIn(from, to).filter((day) => !isRegularPlayDay(day));
}

/**
 * The days of a range that get stored (RW-31). With a name every day is: Friday to Sunday carry only the name, since they
 * are playable anyway. Without one only Monday to Thursday are, as in RW-25.
 *
 * @param {string} from - First day.
 * @param {string} to - Last day.
 * @param {boolean} named - Whether the holiday has a name.
 * @returns {string[]}
 */
export function daysToStore(from: string, to: string, named: boolean): string[] {
  return named ? daysIn(from, to) : weekdaysIn(from, to);
}

/**
 * What adding a range would do: which days get stored (the ones not already holidays), which of those become playable (the
 * Monday to Thursday ones) and whether it also covers days that are playable anyway.
 *
 * @param {string} from - First day.
 * @param {string} to - Last day.
 * @param {ReadonlySet<string>} holidays - The days already stored.
 * @param {boolean} [named] - Whether the holiday has a name.
 * @returns {{ toAdd: string[]; becomePlayable: string[]; nameOnly: string[]; coversPlayDays: boolean }}
 */
export function rangeSummary(from: string, to: string, holidays: ReadonlySet<string>, named = false) {
  const toAdd = daysToStore(from, to, named).filter((day) => !holidays.has(day));
  return {
    toAdd,
    becomePlayable: toAdd.filter((day) => !isRegularPlayDay(day)),
    nameOnly: toAdd.filter(isRegularPlayDay),
    coversPlayDays: daysIn(from, to).some(isRegularPlayDay),
  };
}
