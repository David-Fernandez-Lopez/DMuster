import { countPendingDays } from "./availabilityHorizon";

// RW-14 · the nav bar's counter is the length of the «Pendientes» list.

describe("countPendingDays", () => {
  const days = ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-18"];

  it("counts every day when nothing is answered", () => {
    expect(countPendingDays(days, {})).toBe(4);
  });

  it("does not count the days with an answer, whatever the answer", () => {
    expect(countPendingDays(days, { "2026-12-11": "YES", "2026-12-13": "NO", "2026-12-18": "MAYBE" })).toBe(1);
  });

  it("ignores answers on days the list does not show", () => {
    expect(countPendingDays(days, { "2027-01-01": "YES", "2026-12-12": "ONLINE" })).toBe(3);
  });

  it("is zero when everything is answered or there are no days", () => {
    expect(countPendingDays(days, Object.fromEntries(days.map((day) => [day, "YES"])))).toBe(0);
    expect(countPendingDays([], {})).toBe(0);
  });
});
