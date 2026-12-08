import type { CampaignDayViability } from "@/lib/calendarService";
import { isViable, type Viability } from "@/lib/viability";

/** How the day's panel orders the viewer's campaigns (RW-21). */

const VIABILITY_ORDER: Record<Viability, number> = { S: 0, O: 1, T: 2, N: 3, B: 4 };

/** The three blocks of the panel. */
export type DayGroups = {
  /** Campaigns with a confirmed session, by start time. */
  confirmed: CampaignDayViability[];
  /** The ones the viewer runs, whatever they read, then the viable and the still open. */
  main: CampaignDayViability[];
  /** The ones the viewer only plays that cannot happen: someone says No or is busy. */
  others: CampaignDayViability[];
};

/**
 * Whether the viewer is a DM of a campaign.
 *
 * @param {CampaignDayViability} campaign - The campaign's day.
 * @param {string} viewerId - The logged-in user.
 * @returns {boolean}
 */
export function runsCampaign(campaign: CampaignDayViability, viewerId: string): boolean {
  return campaign.players.some((player) => player.userId === viewerId && player.isDm);
}

/**
 * Splits and orders the viewer's campaigns for one day.
 *
 * @param {CampaignDayViability[]} campaigns - The viewer's campaigns, by name.
 * @param {string} viewerId - The logged-in user.
 * @returns {DayGroups}
 */
export function groupDayCampaigns(campaigns: CampaignDayViability[], viewerId: string): DayGroups {
  const groups: DayGroups = { confirmed: [], main: [], others: [] };
  for (const campaign of campaigns) {
    if (campaign.confirmedSession) {
      groups.confirmed.push(campaign);
    } else if (runsCampaign(campaign, viewerId) || isViable(campaign.viability) || campaign.viability === "T") {
      groups.main.push(campaign);
    } else {
      groups.others.push(campaign);
    }
  }
  groups.confirmed.sort((a, b) =>
    (a.confirmedSession!.startTime ?? "").localeCompare(b.confirmedSession!.startTime ?? ""),
  );
  const byState = (a: CampaignDayViability, b: CampaignDayViability) =>
    VIABILITY_ORDER[a.viability] - VIABILITY_ORDER[b.viability];
  groups.main.sort(
    (a, b) => Number(runsCampaign(b, viewerId)) - Number(runsCampaign(a, viewerId)) || byState(a, b),
  );
  groups.others.sort(byState);
  return groups;
}
