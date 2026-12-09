import { groupHolidays } from "@/lib/holidayGroups";
import type { HolidayWithAuthor } from "@/lib/holidayService";

const holiday = (date: string, groupId: string | null, name: string | null = "Navidad"): HolidayWithAuthor => ({
  id: `h-${date}`,
  date,
  name,
  groupId,
  createdById: "u",
  authorName: "Paola",
});

describe("groupHolidays", () => {
  it("folds the days of one range into one row, in date order", () => {
    const rows = groupHolidays([
      holiday("2026-12-08", null, "Inmaculada"),
      holiday("2026-12-24", "g1"),
      holiday("2026-12-25", "g1"),
      holiday("2026-12-26", "g1"),
      holiday("2026-12-31", null, "Nochevieja"),
    ]);
    expect(rows.map((row) => [row.key, row.days.length, row.isGroup])).toEqual([
      ["h-2026-12-08", 1, false],
      ["g1", 3, true],
      ["h-2026-12-31", 1, false],
    ]);
  });

  it("keeps two adjacent ranges with the same name apart", () => {
    const rows = groupHolidays([holiday("2026-12-24", "a"), holiday("2026-12-25", "a"), holiday("2026-12-26", "b"), holiday("2026-12-27", "b")]);
    expect(rows.map((row) => row.days.length)).toEqual([2, 2]);
  });

  it("a group left with one day shows as a day on its own", () => {
    expect(groupHolidays([holiday("2026-12-24", "a")])[0].isGroup).toBe(false);
  });
});
