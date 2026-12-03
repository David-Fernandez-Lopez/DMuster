/**
 * Where the Crónica 2026 is in time:
 * - `closed`: before the opening; its routes and API answer 404 and nothing links to it;
 * - `entry`: from the opening to the end of the entry period; open, with the home
 *   banner and the /statistics link;
 * - `archive`: afterwards; still reachable by URL (it only holds 2026), no banner.
 */
export type CronicaPhase = "closed" | "entry" | "archive";

/**
 * The phase for a moment in time. Pure: the dates come as parameters.
 *
 * @param {Date} now - The moment to check.
 * @param {string} opensAt - ISO instant the chronicle opens.
 * @param {string} closesAt - ISO instant the entry period ends (exclusive).
 * @returns {CronicaPhase} The phase.
 */
export function cronicaPhase(now: Date, opensAt: string, closesAt: string): CronicaPhase {
  const time = now.getTime();
  if (time < Date.parse(opensAt)) return "closed";
  return time < Date.parse(closesAt) ? "entry" : "archive";
}
