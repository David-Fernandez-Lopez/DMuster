import { toIsoDate } from "@/lib/date";
import { prisma } from "@/lib/prisma";

import { filterRolls, visibleRolls, type RollFilter, type RollVisibility, type StatRoll } from "./rolls";

/**
 * Loads every critical/fumble the statistics and the Crónica may count, ready
 * for the pure metrics: the campaigns' DM rolls hidden by `showDmRolls` are
 * left out, and the optional filter narrows the period, campaigns or imported
 * entries. Like `loadStatisticsData`, it reads the whole (small) log once.
 * To get one player's rolls, pass the result to `rollsOfPlayer`.
 *
 * @param {RollFilter} [filter] - Optional period, campaigns and imported filter.
 * @returns {Promise<StatRoll[]>} The countable rolls, oldest first.
 */
export async function loadStatRolls(filter: RollFilter = {}): Promise<StatRoll[]> {
  const [events, campaigns] = await Promise.all([
    prisma.diceEvent.findMany({
      orderBy: [{ date: "asc" }, { time: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        campaignId: true,
        userId: true,
        characterId: true,
        kind: true,
        date: true,
        time: true,
        createdById: true,
        importKey: true,
        skill: { select: { id: true, key: true, category: true, nameEs: true, nameEn: true } },
      },
    }),
    prisma.campaign.findMany({
      select: { id: true, showDmRolls: true, players: { select: { userId: true, role: true } } },
    }),
  ]);

  const rolls: StatRoll[] = events.map((event) => ({
    id: event.id,
    campaignId: event.campaignId,
    userId: event.userId,
    characterId: event.characterId,
    kind: event.kind,
    skill: event.skill,
    date: toIsoDate(event.date),
    time: event.time,
    createdById: event.createdById,
    imported: event.importKey !== null,
  }));
  const visibility: RollVisibility[] = campaigns.map((campaign) => ({
    id: campaign.id,
    showDmRolls: campaign.showDmRolls,
    roles: new Map(campaign.players.map((player) => [player.userId, player.role])),
  }));

  return filterRolls(visibleRolls(rolls, visibility), filter);
}
