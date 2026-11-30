import type { CampaignDirectory, CronicaI18n } from "./types";

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"];

/**
 * Roman numeral of a folio or chapter (1–14, as the prototype's table).
 *
 * @param {number} n - The number.
 * @returns {string} Its numeral, or "" outside the table.
 */
export function roman(n: number): string {
  return ROMAN[n] ?? "";
}

/**
 * Roman numeral of a year ("MMXXVI" for 2026), for the cover's rubric.
 *
 * @param {number} year - Any positive year.
 * @returns {string} The numeral.
 */
export function romanYear(year: number): string {
  const table: [number, string][] = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let rest = year;
  let out = "";
  for (const [value, numeral] of table) {
    while (rest >= value) {
      out += numeral;
      rest -= value;
    }
  }
  return out;
}

/**
 * Upper-cases the first letter ("marzo y octubre" → "Marzo y octubre").
 *
 * @param {string} text - Any text.
 * @returns {string} The same text, capitalised.
 */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/**
 * Month name in the viewer's language ("marzo"), from its index.
 *
 * @param {CronicaI18n} i18n - Translation context.
 * @param {number} month - 0–11.
 * @returns {string} The name.
 */
export function monthName({ t }: CronicaI18n, month: number): string {
  return t(`cronica.month.m${month}`);
}

/**
 * Joins names the way the viewer's language does ("Marcos y Sofía").
 *
 * @param {CronicaI18n} i18n - Translation context.
 * @param {string[]} items - What to join.
 * @returns {string} The list.
 */
export function joinList({ locale }: CronicaI18n, items: string[]): string {
  return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
}

/**
 * A date without the year ("6 de marzo"), read from "YYYY-MM-DD" with no timezone shift.
 *
 * @param {CronicaI18n} i18n - Translation context.
 * @param {string} iso - "YYYY-MM-DD".
 * @returns {string} The date.
 */
export function dayMonth(i18n: CronicaI18n, iso: string): string {
  const [, month, day] = iso.split("-").map(Number);
  return i18n.t("cronica.date.dayMonth", { day, month: monthName(i18n, month - 1) });
}

/**
 * Weekday (0 = Sunday) of "YYYY-MM-DD", computed in UTC so no timezone moves it.
 *
 * @param {string} iso - "YYYY-MM-DD".
 * @returns {number} 0–6.
 */
export function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/**
 * Name of a campaign from its tag.
 *
 * @param {CampaignDirectory} campaigns - The directory.
 * @param {string} tag - Two-letter tag.
 * @returns {string} Its name (the tag itself if unknown).
 */
export function campaignName(campaigns: CampaignDirectory, tag: string): string {
  return campaigns[tag]?.name ?? tag;
}
