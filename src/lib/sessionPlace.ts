import type { SessionMode } from "@/generated/prisma/enums";

/** The session modes in the order the forms offer them. */
export const SESSION_MODES: SessionMode[] = ["IN_PERSON", "ONLINE", "MIXED"];

/**
 * Says how and where a session is played in one line: «Presencial · Casa de Paola», «Online», or
 * just the place. `null` when the DM said neither, so a card shows nothing at all (RW-30).
 *
 * @param {{ mode: SessionMode | null; location: string | null }} session - The session's mode and place.
 * @param {(key: string) => string} t - Translation function.
 * @returns {string | null} The line, or null when there is nothing to say.
 */
export function sessionPlace(
  session: { mode: SessionMode | null; location: string | null },
  t: (key: string) => string,
): string | null {
  const parts = [session.mode ? t(`sessions.mode.${session.mode}`) : null, session.location].filter(
    (part): part is string => Boolean(part),
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}
