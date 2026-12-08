/** Which rows «Mi disponibilidad» shows (RW-22). */

export type AvailabilityFilter = "pending" | "all";

/**
 * The days on screen. «Pendientes» has the unanswered ones plus those just answered, which stay a moment on their way out.
 *
 * @param {string[]} days - Every day of the horizon, in order.
 * @param {Record<string, unknown>} responses - Answers by day.
 * @param {AvailabilityFilter} filter - The chosen tab.
 * @param {ReadonlySet<string>} leaving - Days answered and still showing.
 * @returns {string[]}
 */
export function visibleDays(
  days: string[],
  responses: Record<string, unknown>,
  filter: AvailabilityFilter,
  leaving: ReadonlySet<string>,
): string[] {
  return filter === "all" ? days : days.filter((day) => !(day in responses) || leaving.has(day));
}
