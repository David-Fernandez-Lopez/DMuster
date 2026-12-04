import { toIsoDateIn } from "@/lib/date";

/** A calendar month, "YYYY-MM". */
export type IsoMonth = string;

/** Matches "YYYY-MM" with a month from 01 to 12. */
export const ISO_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * The instant a character's "at the table since" month is stored as: the 1st of
 * the month at 12:00 UTC. Noon keeps every timezone on the same day, so the month
 * never shifts to a neighbouring one when it is read back in `APP_TIMEZONE`.
 *
 * @param {IsoMonth} month - "YYYY-MM".
 * @returns {Date} The stored instant.
 */
export function monthToStartedAt(month: IsoMonth): Date {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1, 1, 12));
}

/**
 * The month a stored `startedAt` falls in, as the application's timezone reads it
 * (a character created at 23:30 on the 31st belongs to that month, not the next).
 *
 * @param {Date} startedAt - The stored instant.
 * @param {string} timeZone - IANA timezone name (`APP_TIMEZONE`).
 * @returns {IsoMonth} "YYYY-MM".
 */
export function startedAtToMonth(startedAt: Date, timeZone: string): IsoMonth {
  return toIsoDateIn(startedAt, timeZone).slice(0, 7);
}

/**
 * Whether a month is after today's month: a character cannot have started later
 * than now.
 *
 * @param {IsoMonth} month - "YYYY-MM".
 * @param {string} today - Today's day, "YYYY-MM-DD".
 * @returns {boolean} True when the month is still to come.
 */
export function isFutureMonth(month: IsoMonth, today: string): boolean {
  return month > today.slice(0, 7);
}

/**
 * Whether a month is later than another (a character cannot have started after
 * the month it ended in).
 *
 * @param {IsoMonth} month - "YYYY-MM".
 * @param {IsoMonth} other - "YYYY-MM".
 * @returns {boolean} True when `month` is later than `other`.
 */
export function isLaterMonth(month: IsoMonth, other: IsoMonth): boolean {
  return month > other;
}
