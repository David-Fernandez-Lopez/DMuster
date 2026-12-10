import { CampaignRole, DiceEventKind } from "@/generated/prisma/enums";
import { getCalendarViability } from "@/lib/calendarService";
import { listCampaignMembers } from "@/lib/campaignPlayerService";
import { getCampaignRequirements } from "@/lib/campaignRequirementsService";
import { averageGapDays, endOfNextMonth } from "@/lib/campaignSummary";
import { countUnassignedEntriesByPlayer, listCharacters, pairKey } from "@/lib/characterService";
import { listUpcomingSessions } from "@/lib/confirmedSessionService";
import { toIsoDate, toUtcDate } from "@/lib/date";
import { listHolidays } from "@/lib/holidayService";
import { prisma } from "@/lib/prisma";
import { getCampaignStats } from "@/lib/statistics/statisticsService";
import { todayIso } from "@/lib/today";

/**
 * The figures of «La campaña»: games and hours from the statistics, plus the average attendance and rhythm (for the DM) or the
 * viewer's own attendance (for a player). `null` in a figure means there is no data for it.
 *
 * @param {string} campaignId - The campaign.
 * @param {string} userId - The viewer.
 * @returns {Promise<object>} The figures.
 */
async function getFigures(campaignId: string, userId: string) {
  const [view, sessions] = await Promise.all([
    getCampaignStats(campaignId, userId, "all"),
    prisma.confirmedSession.findMany({
      where: { campaignId, cancelledAt: null, date: { lte: toUtcDate(todayIso()) } },
      select: { date: true, attendees: { select: { userId: true } } },
      orderBy: { date: "asc" },
    }),
  ]);
  const mine = sessions.filter((session) => session.attendees.some((attendee) => attendee.userId === userId)).length;

  return {
    played: view?.stats.played ?? 0,
    hours: view && view.stats.timedCount > 0 ? view.stats.hours : null,
    averageAttendancePct: view && view.stats.played > 0 ? view.stats.attendancePct : null,
    myAttendancePct: sessions.length > 0 ? Math.round((mine / sessions.length) * 100) : null,
    gapDays: averageGapDays(sessions.map((session) => toIsoDate(session.date))),
  };
}

/**
 * Everything the Resumen tab shows (RW-16). The caller has already checked that the viewer is a member.
 *
 * @param {string} campaignId - The campaign.
 * @param {string} userId - The viewer.
 * @param {{ isDm: boolean; archived: boolean }} viewer - Their role and whether the campaign is archived.
 * @returns {Promise<object>} The summary's data.
 */
export async function getCampaignSummary(
  campaignId: string,
  userId: string,
  viewer: { isDm: boolean; archived: boolean },
) {
  const today = todayIso();
  const [members, characters, requirements, figures, upcoming] = await Promise.all([
    listCampaignMembers(campaignId),
    listCharacters(campaignId),
    getCampaignRequirements(campaignId),
    getFigures(campaignId, userId),
    viewer.archived ? Promise.resolve([]) : listUpcomingSessions(userId),
  ]);
  const session = upcoming.find((candidate) => candidate.campaignId === campaignId) ?? null;

  let viableDays: { date: string; online: boolean }[] = [];
  if (!viewer.archived && !session) {
    const holidays = await listHolidays();
    const calendar = await getCalendarViability(
      userId,
      today,
      endOfNextMonth(today),
      new Set(holidays.map((holiday) => holiday.date)),
    );
    viableDays = Object.entries(calendar.byDate)
      .flatMap(([date, campaigns]) => {
        const own = campaigns.find((candidate) => candidate.campaignId === campaignId);
        return own && (own.viability === "S" || own.viability === "O") ? [{ date, online: own.viability === "O" }] : [];
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  // Only a player has a character card: their characters and what the active one has rolled.
  const own = characters.filter((character) => character.userId === userId);
  const active = own.find((character) => character.status === "ACTIVE") ?? null;
  const [rolls, unassigned] = viewer.isDm
    ? [[], null]
    : await Promise.all([
        active
          ? prisma.diceEvent.groupBy({ by: ["kind"], where: { characterId: active.id }, _count: { _all: true } })
          : Promise.resolve([]),
        countUnassignedEntriesByPlayer({ campaignId }),
      ]);
  const count = (kind: DiceEventKind) => rolls.find((row) => row.kind === kind)?._count._all ?? 0;

  const optional = new Set(
    requirements?.window.active ? requirements.players.filter((p) => !p.required).map((p) => p.userId) : [],
  );

  return {
    today,
    session,
    viableDays,
    figures,
    character: viewer.isDm
      ? null
      : {
          characters: own,
          unassigned: unassigned?.get(pairKey(campaignId, userId)) ?? { critical: 0, fumble: 0 },
          criticals: count(DiceEventKind.CRITICAL),
          fumbles: count(DiceEventKind.FUMBLE),
        },
    table: [...members]
      // DMs first, then by name (the list already comes by name).
      .sort((a, b) => Number(b.role === CampaignRole.DM) - Number(a.role === CampaignRole.DM))
      .map((member) => ({
        userId: member.userId,
        name: member.name,
        initials: member.initials,
        isDm: member.role === CampaignRole.DM,
        alwaysOptional: member.alwaysOptional,
        optional: optional.has(member.userId),
        character: characters.find((c) => c.userId === member.userId && c.status === "ACTIVE") ?? null,
      })),
    requirements: requirements?.window.active
      ? {
          required: requirements.players.filter((p) => p.required).length,
          total: requirements.players.length,
          minPlayers: requirements.minPlayers,
        }
      : null,
  };
}

/** The data of the Resumen tab. */
export type CampaignSummaryData = Awaited<ReturnType<typeof getCampaignSummary>>;
