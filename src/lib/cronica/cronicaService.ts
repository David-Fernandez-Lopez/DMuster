import { loadStatRolls } from "@/lib/statistics/rollsService";
import { loadStatisticsData } from "@/lib/statistics/statisticsService";

import type { CronicaI18n } from "./types";
import { buildCronicaYear, type CronicaYear } from "./year";

/**
 * Builds a player's chronicle for a year from the database: the statistics
 * loader (sessions, members, answers, holidays) and the year's rolls (all of
 * 2026, imported ones included — P1), then the pure `buildCronicaYear`. The
 * only database-touching part of the chronicle.
 *
 * @param {string} userId - The signed-in user (only their own chronicle).
 * @param {number} year - The chronicle's year.
 * @param {CronicaI18n & { locale: "es" | "en" }} i18n - Viewer's translation and locale (skill names).
 * @returns {Promise<CronicaYear | null>} The chronicle, or null if they are in no campaign.
 */
export async function buildYear(
  userId: string,
  year: number,
  i18n: CronicaI18n & { locale: "es" | "en" },
): Promise<CronicaYear | null> {
  const [data, rolls] = await Promise.all([
    loadStatisticsData(),
    loadStatRolls({ from: `${year}-01-01`, to: `${year}-12-31` }),
  ]);
  return buildCronicaYear({
    userId,
    year,
    today: data.context.today,
    sessions: data.sessions,
    context: data.context,
    rolls,
    locale: i18n.locale,
    i18n,
  });
}
