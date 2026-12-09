import Link from "next/link";

import DayChip from "./DayChip";
import SelfJoinButton from "@/components/sessions/SelfJoinButton";
import ButtonLink from "@/components/ui/ButtonLink";
import Icon from "@/components/ui/Icon";
import SessionPlaceLine from "@/components/sessions/SessionPlaceLine";
import { attendanceLine, relativeDay, sessionRange, viableDaysShown, type PrimaryAction } from "@/lib/campaignSummary";
import type { CampaignSummaryData } from "@/lib/campaignSummaryService";
import { toUtcDate } from "@/lib/date";

interface NextSessionCardProps {
  campaignId: string;
  viewerId: string;
  action: PrimaryAction;
  data: Pick<CampaignSummaryData, "today" | "session" | "viableDays">;
  locale: string;
  t: (key: string, options?: Record<string, unknown>) => string;
}

/** Capitalises the first letter (dates come lowercase in Spanish). */
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * «Próxima partida» (RW-16): the next session with its seal, date, start and end, how far away it is and who is coming; or,
 * with no date, the viable days from today to the end of next month. It holds the summary's **only** main action (`primaryAction`);
 * when there is none, a line says where the viewer stands, with a plain link to the calendar.
 *
 * @param {NextSessionCardProps} props
 * @returns {JSX.Element}
 */
export default function NextSessionCard({ campaignId, viewerId, action, data, locale, t }: NextSessionCardProps) {
  const { session, today, viableDays } = data;
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(toUtcDate(date));
  const monthHref = (date: string) => `/?month=${date.slice(0, 7)}`;
  const calendarHref = monthHref(session?.date ?? viableDays[0]?.date ?? today);

  const attendeeIds = new Set(session?.attendees.map((attendee) => attendee.userId));
  const members = session?.campaignMembers.map((member) => ({ ...member, isAttending: attendeeIds.has(member.userId) }));
  const { shown, more } = viableDaysShown(viableDays);

  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-label font-bold uppercase text-ink-muted">{t("campaigns.summary.next")}</h2>
        {session ? (
          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-help font-bold text-ink">
            {relativeDay(today, session.date, t)}
          </span>
        ) : null}
      </div>

      {session && members ? (
        <>
          <div className="mt-3 flex items-center gap-3 rounded-[var(--radius-control)] bg-brand p-3 text-on-brand">
            <Icon name="seal" className="h-6 w-6 shrink-0" />
            <p className="min-w-0">
              <span className="block font-bold">
                {capital(format(session.date, { weekday: "long", day: "numeric", month: "long" }))}
              </span>
              <span className="block text-ui">{sessionRange(session, t)}</span>
            </p>
          </div>
          <SessionPlaceLine session={session} className="mt-3 text-ui text-ink" />
          <p className="mt-3 text-ui text-ink-muted">{attendanceLine(members, t)}</p>
        </>
      ) : (
        <>
          <p className="mt-2 font-display text-section font-semibold text-ink">{t("campaigns.summary.noDate")}</p>
          <p className="mt-1 text-ui text-ink-muted">
            {viableDays.length > 0
              ? t("campaigns.summary.viableCount", { count: viableDays.length })
              : t("campaigns.summary.noViable")}
          </p>
          {shown.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {shown.map((day) => (
                <li key={day.date}>
                  <DayChip
                    label={capital(format(day.date, { weekday: "short", day: "numeric", month: "short" }))}
                    online={day.online}
                    word={t(day.online ? "availability.short.online" : "availability.short.yes")}
                    href={monthHref(day.date)}
                  />
                </li>
              ))}
              {more > 0 ? (
                <li className="inline-flex min-h-[44px] items-center text-ui text-ink-muted">
                  {t("campaigns.summary.moreDays", { count: more })}
                </li>
              ) : null}
            </ul>
          ) : null}
        </>
      )}

      <div className="mt-4">
        {action === "join" && session ? <SelfJoinButton sessionId={session.id} viewerId={viewerId} /> : null}
        {action === "addPlayers" ? (
          <ButtonLink variant="primary" href={`/campaigns/${campaignId}/players`} className="w-full sm:w-auto">
            {t("campaigns.summary.addPlayers")}
          </ButtonLink>
        ) : null}
        {action === "viableDays" ? (
          <ButtonLink variant="primary" href={calendarHref} className="w-full sm:w-auto">
            {t("campaigns.summary.viableDays")}
          </ButtonLink>
        ) : null}
        {action === null ? (
          <>
            {session ? (
              <p className="text-ui text-ink">
                {attendeeIds.has(viewerId)
                  ? t("campaigns.summary.youAreIn")
                  : session.viewerSelfJoinBlockedBy
                    ? t("sessions.selfJoinBlocked", { campaign: session.viewerSelfJoinBlockedBy })
                    : t("campaigns.summary.cannotJoin")}
              </p>
            ) : null}
            <Link
              href={calendarHref}
              className="inline-flex min-h-[44px] items-center gap-1 text-ui font-semibold text-brand hover:underline"
            >
              {t("campaigns.summary.openCalendar")}
              <Icon name="arrow-right" />
            </Link>
          </>
        ) : null}
      </div>
    </section>
  );
}
