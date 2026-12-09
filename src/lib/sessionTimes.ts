/** Minutes in a day: a session that ends «earlier» than it starts ends the next day. */
const DAY_MINUTES = 24 * 60;

/** Default length of a session, in minutes, used when a start time is first chosen. */
export const DEFAULT_SESSION_MINUTES = 240;

/**
 * Turns "HH:MM" into minutes since midnight.
 *
 * @param {string} time - The wall time, "HH:MM".
 * @returns {number} Minutes since 00:00.
 */
function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * The "HH:MM" that lies `minutes` after a start time, wrapping past midnight («22:00» + 240 = «02:00»).
 *
 * @param {string} startTime - The start, "HH:MM".
 * @param {number} minutes - Minutes to add (non-negative).
 * @returns {string} The end, "HH:MM".
 */
export function endTimeOf(startTime: string, minutes: number): string {
  const total = (toMinutes(startTime) + minutes) % DAY_MINUTES;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Minutes between a start and an end time of the same session. An end that is earlier than the start
 * falls on the next day. Equal times are not a session: `null`.
 *
 * @param {string} startTime - The start, "HH:MM".
 * @param {string} endTime - The end, "HH:MM".
 * @returns {number | null} The length in minutes (1 to 1439), or null when both times are the same.
 */
export function durationBetween(startTime: string, endTime: string): number | null {
  const minutes = (toMinutes(endTime) - toMinutes(startTime) + DAY_MINUTES) % DAY_MINUTES;
  return minutes === 0 ? null : minutes;
}
