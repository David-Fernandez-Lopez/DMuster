import { getCronicaEntry } from "@/lib/cronica/entryService";
import { toIsoDateIn } from "@/lib/date";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";

import { ANNOUNCEMENTS, pendingAnnouncements, type AnnouncementView } from "./announcements";

/**
 * The announcements Nat still has for a person (FA-02), in order, as the client needs them (key, screen, perch, link;
 * never texts). Reads when the account was created, what it has already read and whether the Crónica is open to it, and
 * leaves the deciding to `pendingAnnouncements`. A failure is logged and answered with none: the fairy simply has no news.
 *
 * @param {string} userId - The signed-in user.
 * @param {Date} [now] - The moment (defaults to the current one).
 * @returns {Promise<AnnouncementView[]>}
 */
export async function getPendingAnnouncements(userId: string, now: Date = new Date()): Promise<AnnouncementView[]> {
  try {
    const [user, seen, cronica] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
      prisma.announcementSeen.findMany({ where: { userId }, select: { key: true } }),
      getCronicaEntry(userId, now),
    ]);
    if (!user) return [];

    return pendingAnnouncements(ANNOUNCEMENTS, {
      today: toIsoDateIn(now, env.APP_TIMEZONE),
      joinedOn: toIsoDateIn(user.createdAt, env.APP_TIMEZONE),
      seen: new Set(seen.map((row) => row.key)),
      conditions: { cronica2026: cronica.link },
    }).map(({ key, route, perch, href }) => ({ key, route, perch, href }));
  } catch (error) {
    console.error("[FAIRY/PENDING] Failed to load the announcements:", error);
    return [];
  }
}

/**
 * Records that a person has read an announcement, for good and on every device. Idempotent: reading it twice keeps the
 * first moment.
 *
 * @param {string} userId - The signed-in user.
 * @param {string} key - A key of the catalogue (validated by the caller).
 * @returns {Promise<void>}
 * @throws {Error} When the database write fails.
 */
export async function markAnnouncementSeen(userId: string, key: string): Promise<void> {
  await prisma.announcementSeen.upsert({
    where: { userId_key: { userId, key } },
    create: { userId, key },
    update: {},
  });
}
