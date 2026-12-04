import {
  ISO_MONTH_PATTERN,
  isFutureMonth,
  isLaterMonth,
  monthToStartedAt,
  startedAtToMonth,
} from "./characterDates";

describe("monthToStartedAt / startedAtToMonth", () => {
  it("stores a month as noon UTC of its first day", () => {
    expect(monthToStartedAt("2019-03").toISOString()).toBe("2019-03-01T12:00:00.000Z");
    expect(monthToStartedAt("2026-12").toISOString()).toBe("2026-12-01T12:00:00.000Z");
  });

  it("reads the same month back in any timezone the app might use", () => {
    for (const zone of ["Europe/Madrid", "UTC", "America/Los_Angeles", "Pacific/Auckland", "Asia/Kolkata"]) {
      expect(startedAtToMonth(monthToStartedAt("2019-03"), zone)).toBe("2019-03");
      expect(startedAtToMonth(monthToStartedAt("2020-01"), zone)).toBe("2020-01");
    }
  });

  it("reads an old timestamp as the month the application's clock puts it in", () => {
    // 23:30 on 31 March in Madrid (UTC+2 in summer) is still March; the UTC date is also March here.
    expect(startedAtToMonth(new Date("2026-03-31T21:30:00Z"), "Europe/Madrid")).toBe("2026-03");
    // 23:30 UTC on 31 March is already 1 April in Madrid.
    expect(startedAtToMonth(new Date("2026-03-31T23:30:00Z"), "Europe/Madrid")).toBe("2026-04");
  });
});

describe("month rules", () => {
  it("knows what is in the future", () => {
    expect(isFutureMonth("2027-01", "2026-12-03")).toBe(true);
    expect(isFutureMonth("2026-12", "2026-12-03")).toBe(false);
    expect(isFutureMonth("2019-03", "2026-12-03")).toBe(false);
  });

  it("knows which month is later", () => {
    expect(isLaterMonth("2026-12", "2026-11")).toBe(true);
    expect(isLaterMonth("2026-11", "2026-11")).toBe(false);
    expect(isLaterMonth("2019-03", "2026-11")).toBe(false);
  });

  it("accepts only YYYY-MM with a real month", () => {
    expect(ISO_MONTH_PATTERN.test("2019-03")).toBe(true);
    for (const bad of ["2019-3", "2019-13", "2019-00", "19-03", "2019-03-01", "marzo", ""]) {
      expect(ISO_MONTH_PATTERN.test(bad)).toBe(false);
    }
  });
});
