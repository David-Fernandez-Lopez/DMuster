import {
  attendanceLine,
  averageGapDays,
  endOfNextMonth,
  primaryAction,
  relativeDay,
  sessionRange,
  viableDaysShown,
} from "./campaignSummary";

// RW-16 · the rules of the campaign's Resumen tab.

const t = (key: string, options?: Record<string, unknown>) => (options ? `${key}${JSON.stringify(options)}` : key);

describe("primaryAction", () => {
  const base = { archived: false, isDm: false, playerCount: 4, session: null };

  it("offers nothing in an archived campaign, whatever else is true", () => {
    expect(primaryAction({ ...base, archived: true, isDm: true, playerCount: 0 })).toBeNull();
    expect(primaryAction({ ...base, archived: true, session: { canJoin: true } })).toBeNull();
  });

  it("asks a DM with an empty table to add players", () => {
    expect(primaryAction({ ...base, isDm: true, playerCount: 0 })).toBe("addPlayers");
  });

  it("offers joining to whoever still can", () => {
    expect(primaryAction({ ...base, session: { canJoin: true } })).toBe("join");
    expect(primaryAction({ ...base, isDm: true, session: { canJoin: true } })).toBe("join");
  });

  it("sends a DM with no date to the viable days", () => {
    expect(primaryAction({ ...base, isDm: true })).toBe("viableDays");
  });

  it("leaves everyone else just reading", () => {
    expect(primaryAction(base)).toBeNull();
    expect(primaryAction({ ...base, session: { canJoin: false } })).toBeNull();
    expect(primaryAction({ ...base, isDm: true, session: { canJoin: false } })).toBeNull();
  });
});

describe("relativeDay", () => {
  it("says today, tomorrow and how many days, across months and years", () => {
    expect(relativeDay("2026-12-08", "2026-12-08", t)).toBe("campaigns.summary.today");
    expect(relativeDay("2026-12-31", "2027-01-01", t)).toBe("campaigns.summary.tomorrow");
    expect(relativeDay("2026-12-28", "2027-01-11", t)).toBe('campaigns.summary.inDays{"count":14}');
  });
});

describe("sessionRange", () => {
  it("writes start and end, wrapping past midnight", () => {
    expect(sessionRange({ startTime: "16:30", durationMinutes: 180 }, t)).toBe("16:30 – 19:30");
    expect(sessionRange({ startTime: "23:00", durationMinutes: 180 }, t)).toBe("23:00 – 02:00");
  });

  it("writes only the start without a duration, and «todo el día» without a time", () => {
    expect(sessionRange({ startTime: "20:00", durationMinutes: null }, t)).toBe("20:00");
    expect(sessionRange({ startTime: null, durationMinutes: null }, t)).toBe("sessions.allDay");
  });
});

describe("attendanceLine", () => {
  const member = (name: string, status: "YES" | "NO" | "MAYBE" | null, isAttending: boolean) => ({ name, status, isAttending });

  it("counts who plays and names who said no and who has not answered", () => {
    const line = attendanceLine(
      [member("Ana", "YES", true), member("Sergio", "NO", false), member("Marcos", null, false), member("Lu", "MAYBE", false)],
      t,
    );
    expect(line).toBe(
      'campaigns.summary.playing{"count":1} · campaigns.summary.saidNo{"count":1,"names":"Sergio"} · campaigns.summary.unanswered{"count":1,"names":"Marcos"}',
    );
  });

  it("is just the count when nobody is missing", () => {
    expect(attendanceLine([member("Ana", "YES", true)], t)).toBe('campaigns.summary.playing{"count":1}');
  });
});

describe("viable days and figures", () => {
  it("lists six days and counts the rest", () => {
    expect(viableDaysShown([1, 2, 3])).toEqual({ shown: [1, 2, 3], more: 0 });
    expect(viableDaysShown([1, 2, 3, 4, 5, 6, 7, 8])).toEqual({ shown: [1, 2, 3, 4, 5, 6], more: 2 });
  });

  it("looks as far as the end of next month", () => {
    expect(endOfNextMonth("2026-12-08")).toBe("2027-01-31");
    expect(endOfNextMonth("2027-01-31")).toBe("2027-02-28");
    expect(endOfNextMonth("2026-11-30")).toBe("2026-12-31");
  });

  it("averages the days between games, and needs two of them", () => {
    expect(averageGapDays(["2026-11-01", "2026-11-15", "2026-12-13"])).toBe(21);
    expect(averageGapDays(["2026-11-01"])).toBeNull();
    expect(averageGapDays([])).toBeNull();
  });
});
