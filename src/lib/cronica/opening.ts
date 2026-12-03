import { env } from "@/lib/env";

import { cronicaPhase, type CronicaPhase } from "./phase";

/**
 * The phase right now, with the configured dates (`CRONICA_2026_OPENS_AT`,
 * `CRONICA_2026_CLOSES_AT`).
 *
 * @param {Date} [now] - The moment (defaults to the current one).
 * @returns {CronicaPhase} The phase.
 */
export function currentCronicaPhase(now: Date = new Date()): CronicaPhase {
  return cronicaPhase(now, env.CRONICA_2026_OPENS_AT, env.CRONICA_2026_CLOSES_AT);
}

/**
 * Whether the Crónica 2026 can be served: from the opening on, with no end.
 *
 * @param {Date} [now] - The moment (defaults to the current one).
 * @returns {boolean} True when the chronicle's routes and API may answer.
 */
export function isCronicaOpen(now: Date = new Date()): boolean {
  return currentCronicaPhase(now) !== "closed";
}

/**
 * Whether it is the entry period: the home banner and the /statistics link show.
 *
 * @param {Date} [now] - The moment (defaults to the current one).
 * @returns {boolean} True during the entry period.
 */
export function isCronicaEntryTime(now: Date = new Date()): boolean {
  return currentCronicaPhase(now) === "entry";
}
