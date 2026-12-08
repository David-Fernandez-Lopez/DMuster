import { daysIn, rangeSummary, weekdaysIn } from "@/lib/holidayRange";
import { holidayRangeSchema } from "@/lib/validation/holiday";

// 2026-12-24 is a Thursday.
describe("holiday ranges", () => {
  it("lists the days and keeps only Monday to Thursday as holidays", () => {
    expect(daysIn("2026-12-24", "2026-12-27")).toHaveLength(4);
    expect(weekdaysIn("2026-12-24", "2026-12-29")).toEqual(["2026-12-24", "2026-12-28", "2026-12-29"]);
  });

  it("is empty backwards, too long or with a date that does not exist", () => {
    expect(daysIn("2026-12-27", "2026-12-24")).toEqual([]);
    expect(daysIn("2026-12-01", "2027-01-01")).toEqual([]);
    expect(daysIn("2026-12-01", "2026-12-31")).toHaveLength(31);
    expect(daysIn("2026-02-30", "2026-03-02")).toEqual([]);
  });

  it("says what would be added", () => {
    expect(rangeSummary("2026-12-24", "2026-12-28", new Set(["2026-12-28"]))).toEqual({
      toAdd: ["2026-12-24"],
      coversPlayDays: true,
    });
  });

  it("validates the payload", () => {
    const error = (from: string, to: string) => holidayRangeSchema.safeParse({ from, to }).error?.issues[0].message;
    expect(error("2026-12-24", "2026-12-28")).toBeUndefined();
    expect(error("2026-12-28", "2026-12-24")).toBe("holidays.errors.rangeOrder");
    expect(error("2026-12-01", "2027-01-01")).toBe("holidays.errors.rangeTooLong");
    expect(error("2026-12-25", "2026-12-27")).toBe("holidays.errors.noWeekday");
    expect(error("nope", "2026-12-27")).toBe("holidays.errors.invalidDate");
  });
});
