import { durationBetween, endTimeOf } from "@/lib/sessionTimes";

describe("endTimeOf", () => {
  it("adds minutes to a start time", () => {
    expect(endTimeOf("17:00", 240)).toBe("21:00");
    expect(endTimeOf("16:30", 180)).toBe("19:30");
  });

  it("wraps past midnight", () => {
    expect(endTimeOf("22:00", 240)).toBe("02:00");
    expect(endTimeOf("23:59", 1)).toBe("00:00");
  });
});

describe("durationBetween", () => {
  it("measures the minutes between start and end", () => {
    expect(durationBetween("17:00", "21:00")).toBe(240);
    expect(durationBetween("16:30", "19:45")).toBe(195);
  });

  it("treats an earlier end as the next day", () => {
    expect(durationBetween("22:00", "02:00")).toBe(240);
  });

  it("is null when start and end are the same", () => {
    expect(durationBetween("17:00", "17:00")).toBeNull();
  });

  it("round-trips with endTimeOf", () => {
    expect(durationBetween("21:15", endTimeOf("21:15", 135))).toBe(135);
  });
});
