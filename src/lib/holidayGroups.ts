import type { HolidayWithAuthor } from "@/lib/holidayService";

/** One row of the holidays list: a day on its own, or the days of one range shown together (RW-31). */
export type HolidayRow = {
  /** Stable key: the group's id, or the day's. */
  key: string;
  /** Its days, oldest first (one for a day on its own). */
  days: HolidayWithAuthor[];
  /** Whether the row stands for a range of two or more days. */
  isGroup: boolean;
};

/**
 * Folds holidays into the rows the list shows: the days that share a `groupId` become one row, the others stay alone. A row
 * sits where its first day does, so the list stays in date order.
 *
 * @param {HolidayWithAuthor[]} holidays - Every holiday, oldest first.
 * @returns {HolidayRow[]} The rows, in the order of their first day.
 */
export function groupHolidays(holidays: HolidayWithAuthor[]): HolidayRow[] {
  const rows: HolidayRow[] = [];
  const byGroup = new Map<string, HolidayRow>();
  for (const holiday of holidays) {
    const existing = holiday.groupId ? byGroup.get(holiday.groupId) : undefined;
    if (existing) {
      existing.days.push(holiday);
      existing.isGroup = true;
      continue;
    }
    const row: HolidayRow = { key: holiday.groupId ?? holiday.id, days: [holiday], isGroup: false };
    if (holiday.groupId) byGroup.set(holiday.groupId, row);
    rows.push(row);
  }
  return rows;
}
