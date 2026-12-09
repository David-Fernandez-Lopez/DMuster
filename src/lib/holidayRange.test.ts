import { isEligible } from "@/lib/date";
import { daysIn, daysToStore, rangeSummary, weekdaysIn } from "@/lib/holidayRange";
import { holidayRangeSchema, holidaySchema } from "@/lib/validation/holiday";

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
      becomePlayable: ["2026-12-24"],
      nameOnly: [],
      coversPlayDays: true,
    });
  });

  it("with a name stores every day, and says which only get the name", () => {
    expect(rangeSummary("2026-12-24", "2026-12-27", new Set(), true)).toEqual({
      toAdd: ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"],
      becomePlayable: ["2026-12-24"],
      nameOnly: ["2026-12-25", "2026-12-26", "2026-12-27"],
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

describe("named holidays (RW-31)", () => {
  // 2026-12-21 is a Monday: Monday to Sunday is a whole week.
  it("a named Monday to Sunday range stores 7 days; unnamed, only the 4 weekdays", () => {
    expect(daysToStore("2026-12-21", "2026-12-27", true)).toHaveLength(7);
    expect(daysToStore("2026-12-21", "2026-12-27", false)).toHaveLength(4);
  });

  it("naming a day never changes which days are playable", () => {
    const named = new Set(daysToStore("2026-12-21", "2026-12-27", true));
    const unnamed = new Set(daysToStore("2026-12-21", "2026-12-27", false));
    for (const day of daysIn("2026-12-21", "2026-12-27")) {
      expect(isEligible(day, named)).toBe(isEligible(day, unnamed));
    }
  });

  it("refuses a Friday to Sunday without a name and accepts it with one", () => {
    const error = (extra: object) => holidaySchema.safeParse({ date: "2026-12-25", ...extra }).error?.issues[0].message;
    expect(error({})).toBe("holidays.errors.regularPlayDay");
    expect(error({ name: "   " })).toBe("holidays.errors.regularPlayDay");
    expect(error({ name: "Navidad" })).toBeUndefined();
    expect(holidaySchema.safeParse({ date: "2026-12-24" }).success).toBe(true);
  });

  it("keeps the name to one line of at most 60 characters, trimmed", () => {
    const error = (name: string) => holidaySchema.safeParse({ date: "2026-12-24", name }).error?.issues[0].message;
    expect(error("x".repeat(61))).toBe("holidays.errors.nameTooLong");
    expect(error("a\nb")).toBe("holidays.errors.invalidName");
    expect(holidaySchema.parse({ date: "2026-12-24", name: "  Nochebuena " }).name).toBe("Nochebuena");
  });

  it("a range of only Friday to Sunday needs a name", () => {
    const error = (name?: string) => holidayRangeSchema.safeParse({ from: "2026-12-25", to: "2026-12-27", name }).error?.issues[0].message;
    expect(error()).toBe("holidays.errors.noWeekday");
    expect(error("Navidad")).toBeUndefined();
  });
});
