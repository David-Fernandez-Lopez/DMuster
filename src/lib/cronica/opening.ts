/**
 * Whether the Crónica 2026 can be served. Until CR-09 sets the real opening
 * date (28-12-2026 through `CRONICA_2026_OPENS_AT`), production keeps it closed
 * so nothing leaks before the day; development and the e2e suite keep it open.
 *
 * @returns {boolean} True when the chronicle's routes and API may answer.
 */
export function isCronicaOpen(): boolean {
  return process.env.NODE_ENV !== "production";
}
