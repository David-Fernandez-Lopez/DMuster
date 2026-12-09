import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { isRegularPlayDay, toIsoDate, toUtcDate } from "@/lib/date";
import { daysToStore } from "@/lib/holidayRange";
import { prisma } from "@/lib/prisma";
import { todayIso } from "@/lib/today";

/** Prisma error code raised when a record to update/delete does not exist. */
const RECORD_NOT_FOUND = "P2025";

/** Prisma error code raised on a unique-constraint violation. */
const UNIQUE_VIOLATION = "P2002";

/** A holiday as consumed by the UI and the calendar: id + calendar day. */
export type HolidayDto = {
  id: string;
  /** The holiday's calendar day, "YYYY-MM-DD". */
  date: string;
  /** What the day is called, or `null` for an unnamed one (RW-31). */
  name: string | null;
};

/** A holiday with who added it and the range it came with, for the management screen. */
export type HolidayWithAuthor = HolidayDto & { groupId: string | null; createdById: string; authorName: string };

/** Result of a holiday mutation. `error` holds an i18n key on failure. */
export type HolidayMutationResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

/**
 * Lists every holiday ordered by date ascending, as calendar-day strings. Also
 * consumed by the calendar (roadmap #15) to compute day eligibility.
 *
 * @returns {Promise<HolidayDto[]>} All holidays, oldest first.
 */
export async function listHolidays(): Promise<HolidayDto[]> {
  const holidays = await prisma.holiday.findMany({
    select: { id: true, date: true, name: true },
    orderBy: { date: "asc" },
  });

  return holidays.map((holiday) => ({
    id: holiday.id,
    date: toIsoDate(holiday.date),
    name: holiday.name,
  }));
}

/**
 * Every holiday with its author, oldest first.
 *
 * @returns {Promise<HolidayWithAuthor[]>}
 */
export async function listHolidaysWithAuthor(): Promise<HolidayWithAuthor[]> {
  const holidays = await prisma.holiday.findMany({
    select: { id: true, date: true, name: true, groupId: true, createdById: true, createdBy: { select: { name: true } } },
    orderBy: { date: "asc" },
  });

  return holidays.map((holiday) => ({
    id: holiday.id,
    date: toIsoDate(holiday.date),
    name: holiday.name,
    groupId: holiday.groupId,
    createdById: holiday.createdById,
    authorName: holiday.createdBy.name,
  }));
}

/**
 * Adds the days of a range as holidays in one statement, skipping the ones that already are (they keep their name). With a name
 * every day is stored (Friday to Sunday carry only the name), without one only Monday to Thursday. The days of a range that
 * stores two or more share a `groupId`, so they show and go as one group. The range must already be Zod-validated.
 *
 * @param {string} from - First day.
 * @param {string} to - Last day.
 * @param {string} userId - Id of the DM adding them.
 * @param {string | null} [name] - What the days are called, if anything.
 * @returns {Promise<{ ok: true; added: number } | { ok: false; error: string }>} How many were added, or
 *   `holidays.errors.duplicate` when they all existed.
 */
export async function addHolidayRange(
  from: string,
  to: string,
  userId: string,
  name: string | null = null,
): Promise<{ ok: true; added: number } | { ok: false; error: string }> {
  try {
    const days = daysToStore(from, to, name !== null);
    const groupId = days.length > 1 ? randomUUID() : null;
    const { count } = await prisma.holiday.createMany({
      data: days.map((date) => ({ date: toUtcDate(date), name, groupId, createdById: userId })),
      skipDuplicates: true,
    });
    return count > 0 ? { ok: true, added: count } : { ok: false, error: "holidays.errors.duplicate" };
  } catch (error) {
    console.error("[HOLIDAYS/ADD_RANGE] Failed to add holidays:", error);
    return { ok: false, error: "holidays.errors.unknown" };
  }
}

/**
 * How many availability answers exist on each of the given days, for the "N players already answered that
 * day" line of the remove-holiday confirmation. Days nobody answered are absent from the result.
 *
 * @param {string[]} dates - Calendar days, "YYYY-MM-DD".
 * @returns {Promise<Record<string, number>>} Answer count by day.
 */
export async function countAnswersByDate(dates: string[]): Promise<Record<string, number>> {
  if (dates.length === 0) {
    return {};
  }
  const rows = await prisma.availability.groupBy({
    by: ["date"],
    where: { date: { in: dates.map((date) => toUtcDate(date)) } },
    _count: { _all: true },
  });

  return Object.fromEntries(rows.map((row) => [toIsoDate(row.date), row._count._all]));
}

/**
 * Adds an extra weekday holiday, stored at UTC midnight so the calendar day
 * never shifts with the host timezone. The date must already be Zod-validated
 * (real day, not a Friday or weekend). A duplicate date (unique constraint)
 * surfaces as a friendly i18n error key rather than throwing.
 *
 * @param {string} dateIso - The holiday's calendar day, "YYYY-MM-DD".
 * @param {string} userId - Id of the DM adding it (recorded as `createdById`).
 * @param {string | null} [name] - What the day is called, if anything.
 * @returns {Promise<HolidayMutationResult>} Success with the new id, or an error
 *   key (`holidays.errors.duplicate` / `holidays.errors.unknown`).
 */
export async function addHoliday(
  dateIso: string,
  userId: string,
  name: string | null = null,
): Promise<HolidayMutationResult> {
  try {
    const holiday = await prisma.holiday.create({
      data: { date: toUtcDate(dateIso), name, createdById: userId },
      select: { id: true },
    });

    return { ok: true, id: holiday.id };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === UNIQUE_VIOLATION
    ) {
      return { ok: false, error: "holidays.errors.duplicate" };
    }

    console.error("[HOLIDAYS/ADD] Failed to add holiday:", error);
    return { ok: false, error: "holidays.errors.unknown" };
  }
}

/**
 * Removes a holiday by id, refusing while a confirmed session still depends on
 * it, and recording who did it.
 *
 * Holidays are global: a weekday is playable for the whole instance or for
 * nobody, so removing one takes the day away from every campaign at once, not
 * only from the person tapping the button. What happens to a session already
 * confirmed on that day is worse than it disappearing — it stays in the
 * database with its `activeDate`, keeps occupying the one-session-per-day slot
 * so its campaign cannot confirm that date again, and it stays in the
 * attendees' calendar feeds. Invisible in the app, alive everywhere else.
 *
 * The guard only applies from today onwards. A past holiday cannot cost anyone
 * a session that has not happened yet, and blocking those would leave the list
 * accumulating entries nobody can ever clear.
 *
 * The check and the delete share a transaction, which closes the ordinary
 * overlap but not a session confirmed in the same instant; that class of race
 * is what the conditional-write work addresses across the codebase.
 *
 * @param {string} id - Id of the holiday to remove.
 * @param {string} actorId - Id of the user performing the removal, for the audit line.
 * @returns {Promise<HolidayMutationResult>} Success with the id, or an error key
 *   (`holidays.errors.notFound` / `holidays.errors.hasSessions` /
 *   `holidays.errors.unknown`).
 */
export async function removeHoliday(
  id: string,
  actorId: string,
): Promise<HolidayMutationResult> {
  try {
    const removed = await prisma.$transaction(async (tx) => {
      const holiday = await tx.holiday.findUnique({
        where: { id },
        select: { date: true },
      });
      if (!holiday) {
        return { ok: false, error: "holidays.errors.notFound" } as const;
      }

      const dateIso = toIsoDate(holiday.date);

      // A Friday to Sunday is playable anyway: removing its name cannot cost anyone a session.
      if (dateIso >= todayIso() && !isRegularPlayDay(dateIso)) {
        const activeSessions = await tx.confirmedSession.count({
          where: { date: holiday.date, cancelledAt: null },
        });
        if (activeSessions > 0) {
          return { ok: false, error: "holidays.errors.hasSessions" } as const;
        }
      }

      await tx.holiday.delete({ where: { id }, select: { id: true } });
      return { ok: true, id, dateIso } as const;
    });

    if (!removed.ok) {
      return removed;
    }

    // The row itself carried the only record of who added it, and deleting it
    // takes that with it — so without this line nobody could tell who removed a
    // date that every campaign depended on, or when.
    console.info(
      `[HOLIDAYS/REMOVE] ${removed.dateIso} removed by user ${actorId} at ${new Date().toISOString()}`,
    );

    return { ok: true, id: removed.id };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === RECORD_NOT_FOUND
    ) {
      return { ok: false, error: "holidays.errors.notFound" };
    }

    console.error("[HOLIDAYS/REMOVE] Failed to remove holiday:", error);
    return { ok: false, error: "holidays.errors.unknown" };
  }
}

/**
 * Removes every day of the range a holiday came with (RW-31), or just that day when it came alone. All or nothing: if a
 * Monday to Thursday of the group still has an active session from today on, none is removed (the same guard as removing
 * one day, since removing it takes the day away from every campaign). Friday to Sunday days only carry a name, so they never
 * block.
 *
 * @param {string} id - Id of any holiday of the group.
 * @param {string} actorId - Id of the user performing the removal, for the audit line.
 * @returns {Promise<{ ok: true; removed: number } | { ok: false; error: string }>} How many days went, or the error key
 *   (`holidays.errors.notFound` / `holidays.errors.hasSessions` / `holidays.errors.unknown`).
 */
export async function removeHolidayGroup(
  id: string,
  actorId: string,
): Promise<{ ok: true; removed: number } | { ok: false; error: string }> {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const holiday = await tx.holiday.findUnique({ where: { id }, select: { groupId: true } });
      if (!holiday) {
        return { ok: false, error: "holidays.errors.notFound" } as const;
      }

      const days = holiday.groupId
        ? await tx.holiday.findMany({ where: { groupId: holiday.groupId }, select: { id: true, date: true } })
        : await tx.holiday.findMany({ where: { id }, select: { id: true, date: true } });

      const today = todayIso();
      const weekdays = days.filter((day) => toIsoDate(day.date) >= today && !isRegularPlayDay(toIsoDate(day.date)));
      if (weekdays.length > 0) {
        const activeSessions = await tx.confirmedSession.count({
          where: { date: { in: weekdays.map((day) => day.date) }, cancelledAt: null },
        });
        if (activeSessions > 0) {
          return { ok: false, error: "holidays.errors.hasSessions" } as const;
        }
      }

      const { count } = await tx.holiday.deleteMany({ where: { id: { in: days.map((day) => day.id) } } });
      return { ok: true, removed: count, from: toIsoDate(days[0].date) } as const;
    });

    if (!result.ok) {
      return result;
    }

    console.info(
      `[HOLIDAYS/REMOVE_GROUP] ${result.removed} day(s) from ${result.from} removed by user ${actorId} at ${new Date().toISOString()}`,
    );
    return { ok: true, removed: result.removed };
  } catch (error) {
    console.error("[HOLIDAYS/REMOVE_GROUP] Failed to remove holidays:", error);
    return { ok: false, error: "holidays.errors.unknown" };
  }
}
