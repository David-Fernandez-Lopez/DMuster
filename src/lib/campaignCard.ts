import { toUtcDate } from "@/lib/date";

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** What a card of «Mis campañas» says about the campaign's next game (RW-24). */
export type CardNext =
  | { kind: "session"; date: string; startTime: string | null; running: boolean }
  | { kind: "none"; viableDays: number | null };

/**
 * The card's first line: the system and, for a master, how many players there are; for a player, who runs it and their
 * character. Parts without data are left out.
 *
 * @param {object} card - The card's facts.
 * @param {Translate} t - Translation function.
 * @returns {string}
 */
export function cardSubtitle(
  card: {
    systemName: string | null;
    isDm: boolean;
    playerCount: number;
    masters: string[];
    characterName: string | null;
  },
  t: Translate,
): string {
  const parts = card.isDm
    ? [card.systemName, t("campaigns.card.players", { count: card.playerCount })]
    : [
        card.systemName,
        t("sessions.masters", { names: card.masters.join(", ") }),
        card.characterName ?? t("campaigns.card.noCharacter"),
      ];
  return parts.filter(Boolean).join(" · ");
}

/**
 * The card's second line: the next session («Hoy · 16:30 · en curso», «Sáb 5 dic · 16:30») or that there is no date, with
 * the number of viable days for a master (`viableDays` is `null` for a player).
 *
 * @param {CardNext} next - The next game.
 * @param {string} today - Today, "YYYY-MM-DD".
 * @param {string} locale - The viewer's language.
 * @param {Translate} t - Translation function.
 * @returns {string}
 */
export function nextLine(next: CardNext, today: string, locale: string, t: Translate): string {
  if (next.kind === "none") {
    const viable = next.viableDays ? t("campaigns.card.viableDays", { count: next.viableDays }) : null;
    return [t("campaigns.card.noDate"), viable].filter(Boolean).join(" · ");
  }
  const short = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })
    .format(toUtcDate(next.date))
    .replace(/[.,]/g, "");
  const day = next.date === today ? t("calendar.today") : short.charAt(0).toUpperCase() + short.slice(1);
  return [day, next.startTime, next.running ? t("campaigns.card.running") : null].filter(Boolean).join(" · ");
}
