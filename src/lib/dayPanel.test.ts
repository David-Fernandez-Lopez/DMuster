import type { CampaignDayViability } from "@/lib/calendarService";
import { groupDayCampaigns } from "@/lib/dayPanel";
import type { Viability } from "@/lib/viability";

// RW-21 · the order of the day's panel.

/** A campaign's day; `dm` makes the viewer run it, `time` confirms it. */
function campaign(id: string, viability: Viability, { dm = false, time }: { dm?: boolean; time?: string } = {}) {
  return {
    campaignId: id,
    viability,
    players: [{ userId: "me", isDm: dm }],
    confirmedSession: time ? { startTime: time } : null,
  } as unknown as CampaignDayViability;
}

const ids = (list: CampaignDayViability[]) => list.map((c) => c.campaignId);

describe("groupDayCampaigns", () => {
  it("puts sessions first by time, then what the viewer runs, then viable and open, and folds the rest", () => {
    const groups = groupDayCampaigns(
      [
        campaign("playBusy", "B"),
        campaign("playMaybe", "T"),
        campaign("playYes", "S"),
        campaign("runNo", "N", { dm: true }),
        campaign("late", "S", { time: "22:00" }),
        campaign("early", "B", { time: "10:00" }),
        campaign("runOnline", "O", { dm: true }),
        campaign("playNo", "N"),
      ],
      "me",
    );
    expect(ids(groups.confirmed)).toEqual(["early", "late"]);
    expect(ids(groups.main)).toEqual(["runOnline", "runNo", "playYes", "playMaybe"]);
    expect(ids(groups.others)).toEqual(["playNo", "playBusy"]);
  });
});
