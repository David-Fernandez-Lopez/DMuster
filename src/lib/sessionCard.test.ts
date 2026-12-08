import { attendeeMark, isInProgress } from "@/lib/sessionCard";

describe("isInProgress", () => {
  const session = { date: "2026-12-12", startTime: "16:30", durationMinutes: 180 };
  const at = (time: string, date = "2026-12-12") => ({ date, time });

  it("runs from the start to the end", () => {
    expect(isInProgress(session, at("16:29"))).toBe(false);
    expect(isInProgress(session, at("16:30"))).toBe(true);
    expect(isInProgress(session, at("19:30"))).toBe(false);
    expect(isInProgress(session, at("17:00", "2026-12-11"))).toBe(false);
  });

  it("lasts the day without a start, and until midnight without a duration", () => {
    expect(isInProgress({ ...session, startTime: null, durationMinutes: null }, at("00:00"))).toBe(true);
    expect(isInProgress({ ...session, durationMinutes: null }, at("23:59"))).toBe(true);
  });
});

describe("attendeeMark", () => {
  it("marks everything but a plain Sí", () => {
    expect(["YES", "ONLINE", "MAYBE", "NO", null].map((s) => attendeeMark(s as never))).toEqual([null, "O", "T", "N", "NONE"]);
  });
});
