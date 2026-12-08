import type { PlayerStatusValue } from "@/lib/calendarService";

/** Pure rules of a card of «Próximas partidas» (RW-23). */

/**
 * Whether a session is being played right now: from its start to its end, or the whole day when it has no start. Without a
 * duration it lasts until midnight. Both dates and times are wall time in the app's zone (`nowStamp`).
 *
 * @param {{ date: string; startTime: string | null; durationMinutes: number | null }} session - The session.
 * @param {{ date: string; time: string }} now - The current day and time.
 * @returns {boolean}
 */
export function isInProgress(
  session: { date: string; startTime: string | null; durationMinutes: number | null },
  now: { date: string; time: string },
): boolean {
  if (session.date !== now.date) return false;
  if (!session.startTime) return true;
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const start = minutes(session.startTime);
  const end = session.durationMinutes ? start + session.durationMinutes : 24 * 60;
  const current = minutes(now.time);
  return current >= start && current < end;
}

/** What is worth marking on someone who plays: anything but a plain «Sí». */
export type AttendeeMark = "O" | "T" | "N" | "NONE";

/**
 * The exception to mark beside an attendee's name, if any.
 *
 * @param {PlayerStatusValue} status - Their answer for the day.
 * @returns {AttendeeMark | null} `null` for a «Sí».
 */
export function attendeeMark(status: PlayerStatusValue): AttendeeMark | null {
  if (status === "YES") return null;
  if (status === "ONLINE") return "O";
  if (status === "MAYBE") return "T";
  if (status === "NO") return "N";
  return "NONE";
}
