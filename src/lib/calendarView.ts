import type { CampaignDayViability } from "@/lib/calendarService";
import { addDays, isEligible, isRegularPlayDay } from "@/lib/date";
import type { Viability } from "@/lib/viability";

/** Pure rules of what the calendar shows for a day, in the month's cell and in the list's row (RW-20). */

const VIABILITY_ORDER: Record<Viability, number> = { S: 0, O: 1, T: 2, N: 3, B: 4 };

/** The part of the filters that narrows the user's own campaigns. */
export type DayFilters = {
  campaignIds: ReadonlySet<string>;
  masterIds: ReadonlySet<string>;
  viabilities: ReadonlySet<Viability>;
};

/** What a day shows of the user's own campaigns. */
export type DayChips = {
  /** Confirmed sessions, by start time. */
  sessions: { campaignId: string; tag: string; name: string; startTime: string | null }[];
  /** The campaigns that pass the filters and have no session, best state first. */
  chips: { campaignId: string; tag: string; name: string; colorSlot: number; viability: Viability }[];
};

/**
 * A day's seals and pills. A confirmed session is always shown, whatever its viability reads, unless its campaign or master is
 * filtered out; the other campaigns also have to pass the viability filter (by default all but N), best first. None is
 * folded away: seeing each campaign's state without opening the day is the point.
 *
 * @param {CampaignDayViability[]} campaigns - The user's campaigns that day, by name.
 * @param {DayFilters} filters - The active selection.
 * @param {number} allMasters - How many masters there are to choose from (all selected = no filter).
 * @returns {DayChips}
 */
export function dayChips(campaigns: CampaignDayViability[], filters: DayFilters, allMasters: number): DayChips {
  const mine = campaigns.filter(
    (campaign) =>
      filters.campaignIds.has(campaign.campaignId) &&
      (filters.masterIds.size === allMasters ||
        campaign.players.some((player) => player.isDm && filters.masterIds.has(player.userId))),
  );
  const sessions = mine
    .filter((campaign) => campaign.confirmedSession !== null)
    .map((campaign) => ({
      campaignId: campaign.campaignId,
      tag: campaign.tag,
      name: campaign.name,
      startTime: campaign.confirmedSession!.startTime,
    }))
    .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
  const passing = mine
    .filter((campaign) => campaign.confirmedSession === null && filters.viabilities.has(campaign.viability))
    .sort((a, b) => VIABILITY_ORDER[a.viability] - VIABILITY_ORDER[b.viability]);

  return {
    sessions,
    chips: passing.map(({ campaignId, tag, name, colorSlot, viability }) => ({
      campaignId,
      tag,
      name,
      colorSlot,
      viability,
    })),
  };
}

/** A block of the list: one weekend, or a run of weekday holidays. */
export type DayGroup = { kind: "weekend" | "holiday"; days: string[] };

/**
 * Groups the eligible days of a list: each Friday to Sunday is one weekend, and consecutive Monday to Thursday holidays are one
 * group. Days that cannot be played are left out.
 *
 * @param {string[]} days - Consecutive or not, in order.
 * @param {Set<string>} holidays - Holiday dates.
 * @returns {DayGroup[]}
 */
export function groupListDays(days: string[], holidays: Set<string>): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const day of days.filter((iso) => isEligible(iso, holidays))) {
    const kind = isRegularPlayDay(day) ? "weekend" : "holiday";
    const last = groups[groups.length - 1];
    const previous = last?.days[last.days.length - 1];
    // A weekend reaches two days (Friday to Sunday, one may be missing); a holiday run only the next day.
    const joins =
      last?.kind === kind &&
      (previous === addDays(day, -1) || (kind === "weekend" && previous === addDays(day, -2)));
    if (joins) {
      last.days.push(day);
    } else {
      groups.push({ kind, days: [day] });
    }
  }
  return groups;
}
