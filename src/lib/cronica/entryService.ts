import { env } from "@/lib/env";
import { toIsoDateIn } from "@/lib/date";
import { prisma } from "@/lib/prisma";

import { isCronicaEntryTime } from "./opening";

/** The year of the chronicle this entry point opens. */
export const ENTRY_YEAR = 2026;

/** What the app shows to lead a person to their chronicle. */
export type CronicaEntry = {
  /** The home / statistics banner (until closed with its X). */
  banner: boolean;
  /** The "Crónica 2026" link beside the statistics title. */
  link: boolean;
};

/**
 * What to show a person for the Crónica during its entry period: the link while
 * it lasts, and the banner unless they closed it (`User.cronicaDismissedYear`,
 * kept on the account so it stays closed on every device). Only someone with a
 * chronicle sees either: a member of a campaign by the end of the year. Nothing
 * at all outside the entry period.
 *
 * @param {string} userId - The signed-in user.
 * @param {Date} [now] - The moment (defaults to the current one).
 * @returns {Promise<CronicaEntry>} What to show.
 */
export async function getCronicaEntry(userId: string, now: Date = new Date()): Promise<CronicaEntry> {
  if (!isCronicaEntryTime(now)) return { banner: false, link: false };

  const [user, firstMembership] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { cronicaDismissedYear: true } }),
    prisma.campaignPlayer.findFirst({ where: { userId }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
  ]);
  const hasChronicle =
    firstMembership !== null && toIsoDateIn(firstMembership.createdAt, env.APP_TIMEZONE) <= `${ENTRY_YEAR}-12-31`;
  if (!hasChronicle) return { banner: false, link: false };
  return { banner: user?.cronicaDismissedYear !== ENTRY_YEAR, link: true };
}

/**
 * Closes the banner for good: stores the year on the account.
 *
 * @param {string} userId - The signed-in user.
 * @param {number} year - The chronicle's year.
 * @returns {Promise<void>}
 */
export async function dismissCronicaBanner(userId: string, year: number): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { cronicaDismissedYear: year } });
}
