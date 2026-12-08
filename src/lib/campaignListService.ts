import { CampaignRole } from "@/generated/prisma/enums";
import { getCalendarViability } from "@/lib/calendarService";
import type { CardNext } from "@/lib/campaignCard";
import { listCampaignsForUser, type CampaignWithRole } from "@/lib/campaignService";
import { endOfNextMonth } from "@/lib/campaignSummary";
import { listCharactersOfUser } from "@/lib/characterService";
import { listUpcomingSessions } from "@/lib/confirmedSessionService";
import { toUtcDate } from "@/lib/date";
import { listHolidays } from "@/lib/holidayService";
import { prisma } from "@/lib/prisma";
import { isInProgress } from "@/lib/sessionCard";
import { nowStamp } from "@/lib/today";

/** A card of «Mis campañas» (RW-24). */
export type CampaignCardData = CampaignWithRole & {
  systemName: string | null;
  masters: string[];
  /** Members who are not masters. */
  playerCount: number;
  /** The viewer's active character, if they play the campaign and have one. */
  characterName: string | null;
  /** Sessions already played, for the archived cards. */
  played: number;
  next: CardNext;
};

/**
 * The viewer's campaigns with everything their cards show. Viable days are counted only for the campaigns the viewer runs
 * that have no session ahead, over the same window as the summary tab (today to the end of next month).
 *
 * @param {string} userId - The viewer.
 * @returns {Promise<{ today: string; cards: CampaignCardData[] }>} The cards, by campaign name.
 */
export async function listCampaignCards(userId: string): Promise<{ today: string; cards: CampaignCardData[] }> {
  const now = nowStamp();
  const campaigns = await listCampaignsForUser(userId);
  const ids = campaigns.map((campaign) => campaign.id);
  const [details, characters, upcoming, played] = await Promise.all([
    prisma.campaign.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        system: { select: { name: true } },
        players: { select: { role: true, user: { select: { name: true } } } },
      },
    }),
    listCharactersOfUser(userId),
    listUpcomingSessions(userId),
    prisma.confirmedSession.groupBy({
      by: ["campaignId"],
      where: { campaignId: { in: ids }, cancelledAt: null, date: { lte: toUtcDate(now.date) } },
      _count: { _all: true },
    }),
  ]);

  const needsViable = campaigns.some(
    (campaign) =>
      campaign.role === CampaignRole.DM &&
      !campaign.archivedAt &&
      !upcoming.some((session) => session.campaignId === campaign.id),
  );
  const viability = needsViable
    ? await getCalendarViability(
        userId,
        now.date,
        endOfNextMonth(now.date),
        new Set((await listHolidays()).map((holiday) => holiday.date)),
      )
    : null;
  const viableDaysOf = (campaignId: string) =>
    Object.values(viability?.byDate ?? {}).filter((day) =>
      day.some((own) => own.campaignId === campaignId && (own.viability === "S" || own.viability === "O")),
    ).length;

  const cards = campaigns.map((campaign): CampaignCardData => {
    const detail = details.find((row) => row.id === campaign.id);
    const masters = (detail?.players ?? [])
      .filter((player) => player.role === CampaignRole.DM)
      .map((player) => player.user.name)
      .sort((a, b) => a.localeCompare(b));
    const session = upcoming.find((candidate) => candidate.campaignId === campaign.id);
    return {
      ...campaign,
      systemName: detail?.system?.name ?? null,
      masters,
      playerCount: (detail?.players.length ?? 0) - masters.length,
      characterName:
        campaign.role === CampaignRole.PLAYER
          ? (characters.find((c) => c.campaignId === campaign.id && c.status === "ACTIVE")?.name ?? null)
          : null,
      played: played.find((row) => row.campaignId === campaign.id)?._count._all ?? 0,
      next: session
        ? { kind: "session", date: session.date, startTime: session.startTime, running: isInProgress(session, now) }
        : { kind: "none", viableDays: campaign.role === CampaignRole.DM ? viableDaysOf(campaign.id) : null },
    };
  });

  return { today: now.date, cards };
}
