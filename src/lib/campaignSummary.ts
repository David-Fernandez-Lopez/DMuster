import type { PlayerStatusValue } from "@/lib/calendarService";
import { toUtcDate } from "@/lib/date";

/** Pure rules of a campaign's Resumen tab (RW-16); the data comes from `campaignSummaryService`. */

type Translate = (key: string, options?: Record<string, unknown>) => string;

const DAY_MS = 86_400_000;

/** The one main action of the summary, if any. */
export type PrimaryAction = "addPlayers" | "viableDays" | "join" | null;

/**
 * Decides the single main action of the summary: nothing in an archived campaign; a DM with an empty table adds players; whoever
 * can still sign up for the next session joins it; a DM with no date looks at the viable days. Everyone else only reads.
 *
 * @param {object} input
 * @param {boolean} input.archived - The campaign is archived.
 * @param {boolean} input.isDm - The viewer runs it.
 * @param {number} input.playerCount - Members who are not DMs.
 * @param {{ canJoin: boolean } | null} input.session - The next session, or `null`.
 * @returns {PrimaryAction} The action.
 */
export function primaryAction(input: {
  archived: boolean;
  isDm: boolean;
  playerCount: number;
  session: { canJoin: boolean } | null;
}): PrimaryAction {
  if (input.archived) return null;
  if (input.isDm && input.playerCount === 0) return "addPlayers";
  if (input.session?.canJoin) return "join";
  if (input.isDm && !input.session) return "viableDays";
  return null;
}

/**
 * How far away a day is, for the pill over the next session: «Hoy», «Mañana», «En 14 días».
 *
 * @param {string} today - "YYYY-MM-DD".
 * @param {string} date - "YYYY-MM-DD", today or later.
 * @param {Translate} t - The translator.
 * @returns {string} The words.
 */
export function relativeDay(today: string, date: string, t: Translate): string {
  const days = Math.round((toUtcDate(date).getTime() - toUtcDate(today).getTime()) / DAY_MS);
  if (days <= 0) return t("campaigns.summary.today");
  if (days === 1) return t("campaigns.summary.tomorrow");
  return t("campaigns.summary.inDays", { count: days });
}

/**
 * A session's start and end as the cards write them: «16:30 – 19:30», just the start when it has no duration, or «Todo el día».
 * An end past midnight wraps («23:00 – 02:00»).
 *
 * @param {{ startTime: string | null; durationMinutes: number | null }} session - The session's time fields.
 * @param {Translate} t - The translator.
 * @returns {string} The range.
 */
export function sessionRange(
  session: { startTime: string | null; durationMinutes: number | null },
  t: Translate,
): string {
  if (!session.startTime) return t("sessions.allDay");
  if (!session.durationMinutes) return session.startTime;
  const [hours, minutes] = session.startTime.split(":").map(Number);
  const end = (hours * 60 + minutes + session.durationMinutes) % (24 * 60);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${session.startTime} – ${pad(Math.floor(end / 60))}:${pad(end % 60)}`;
}

/**
 * Who is coming to the next session and who is missing: «Juegan 5 · Sergio no puede · Marcos aún no ha respondido».
 *
 * @param {{ name: string; status: PlayerStatusValue; isAttending: boolean }[]} members - Every member of the campaign.
 * @param {Translate} t - The translator.
 * @returns {string} The line.
 */
export function attendanceLine(
  members: { name: string; status: PlayerStatusValue; isAttending: boolean }[],
  t: Translate,
): string {
  const playing = members.filter((member) => member.isAttending).length;
  const absent = members.filter((member) => !member.isAttending);
  const saidNo = absent.filter((member) => member.status === "NO").map((member) => member.name);
  const unanswered = absent.filter((member) => member.status === null).map((member) => member.name);

  return [
    t("campaigns.summary.playing", { count: playing }),
    saidNo.length > 0 ? t("campaigns.summary.saidNo", { count: saidNo.length, names: saidNo.join(", ") }) : null,
    unanswered.length > 0
      ? t("campaigns.summary.unanswered", { count: unanswered.length, names: unanswered.join(", ") })
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** How many viable days the summary lists before «y N más». */
export const VIABLE_DAYS_SHOWN = 6;

/**
 * The viable days to list and how many are left out.
 *
 * @param {T[]} days - Every viable day, in order.
 * @returns {{ shown: T[]; more: number }} The first ones and the rest's count.
 */
export function viableDaysShown<T>(days: T[]): { shown: T[]; more: number } {
  return { shown: days.slice(0, VIABLE_DAYS_SHOWN), more: Math.max(0, days.length - VIABLE_DAYS_SHOWN) };
}

/**
 * The last day of the month after a date's: how far ahead the summary looks for viable days.
 *
 * @param {string} today - "YYYY-MM-DD".
 * @returns {string} "YYYY-MM-DD".
 */
export function endOfNextMonth(today: string): string {
  const [year, month] = today.split("-").map(Number);
  // Day 0 of the month two ahead (`month` is 1-based) is the last day of the next one.
  return new Date(Date.UTC(year, month + 1, 0)).toISOString().slice(0, 10);
}

/**
 * The usual rhythm of a campaign: the average days between one game and the next.
 *
 * @param {string[]} dates - Days played, ascending.
 * @returns {number | null} Whole days, or `null` with fewer than two games.
 */
export function averageGapDays(dates: string[]): number | null {
  if (dates.length < 2) return null;
  const span = toUtcDate(dates[dates.length - 1]).getTime() - toUtcDate(dates[0]).getTime();
  return Math.round(span / DAY_MS / (dates.length - 1));
}
