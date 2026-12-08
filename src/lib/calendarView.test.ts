import { dayChips, groupListDays } from "@/lib/calendarView";
import type { CampaignDayViability } from "@/lib/calendarService";
import type { Viability } from "@/lib/viability";

// RW-20 · what a day shows in the month's cell and in the list.

/** A campaign's day; `time` gives it a confirmed session. */
function campaign(id: string, viability: Viability, time?: string): CampaignDayViability {
  return {
    campaignId: id,
    name: id,
    tag: id.slice(0, 2).toUpperCase(),
    colorSlot: 0,
    viability,
    players: [{ userId: `dm-${id}`, isDm: true, status: "YES" }],
    confirmedSession: time ? { startTime: time } : null,
  } as unknown as CampaignDayViability;
}

const filters = (ids: string[], viabilities: Viability[] = ["S", "O", "T", "B"], masters = ids.map((id) => `dm-${id}`)) => ({
  campaignIds: new Set(ids),
  masterIds: new Set(masters),
  viabilities: new Set(viabilities),
});

describe("dayChips", () => {
  const day = [
    campaign("a", "T"),
    campaign("b", "O"),
    campaign("c", "S"),
    campaign("d", "S"),
    campaign("e", "B", "16:30"),
  ];
  const ids = ["a", "b", "c", "d", "e"];

  it("shows the session whatever it reads, then every other campaign, best state first", () => {
    const shown = dayChips(day, filters(ids), 5);
    expect(shown.sessions.map((s) => s.campaignId)).toEqual(["e"]);
    expect(shown.chips.map((c) => c.campaignId)).toEqual(["c", "d", "b", "a"]);
  });

  it("shows other states when the viability filter asks for them", () => {
    expect(dayChips(day, filters(ids, ["T"]), 5).chips.map((c) => c.campaignId)).toEqual(["a"]);
  });

  it("drops a filtered campaign or master, session included", () => {
    expect(dayChips(day, filters(["c"]), 5)).toMatchObject({ sessions: [] });
    expect(dayChips(day, filters(ids, ["S", "O"], ["dm-c"]), 5).chips.map((c) => c.campaignId)).toEqual(["c"]);
  });
});

describe("groupListDays", () => {
  // December 2026: the 4th is a Friday, the 8th a Tuesday.
  const days = Array.from({ length: 13 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);

  it("keeps only eligible days, one group per weekend and per holiday run", () => {
    expect(groupListDays(days, new Set(["2026-12-07", "2026-12-08"]))).toEqual([
      { kind: "weekend", days: ["2026-12-04", "2026-12-05", "2026-12-06"] },
      { kind: "holiday", days: ["2026-12-07", "2026-12-08"] },
      { kind: "weekend", days: ["2026-12-11", "2026-12-12", "2026-12-13"] },
    ]);
  });

  it("does not join two weekends", () => {
    expect(groupListDays(["2026-12-06", "2026-12-11"], new Set())).toHaveLength(2);
  });
});
