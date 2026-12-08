import { useTranslation } from "react-i18next";

import DayContent, { PILL_GRID } from "@/components/calendar/DayContent";
import StatusIcon, { STATUS_TEXT_CLASS } from "@/components/status/StatusIcon";
import Rune from "@/components/ui/Rune";
import type { ForeignSessionDto } from "@/lib/calendarService";
import type { DayChips, DayGroup } from "@/lib/calendarView";
import { toUtcDate } from "@/lib/date";
import type { ResponseStatus, Viability } from "@/lib/viability";

const ANSWER: Record<ResponseStatus, Viability> = { YES: "S", ONLINE: "O", MAYBE: "T", NO: "N" };

type CalendarListProps = {
  groups: DayGroup[];
  locale: string;
  responses: Record<string, ResponseStatus>;
  chipsOf: (iso: string) => DayChips;
  foreignOf: (iso: string) => ForeignSessionDto[];
  /** What to say of a day with nothing to show. */
  emptyLine: () => string;
  onSelect: (iso: string) => void;
};

/**
 * The calendar as a list (RW-20): only the days that can be played, grouped by weekend or holiday. Each row opens the day's
 * panel and shows the date, what the day holds and the user's own answer as an icon.
 *
 * @param {CalendarListProps} props
 * @returns {JSX.Element}
 */
export default function CalendarList({ groups, locale, responses, chipsOf, foreignOf, emptyLine, onSelect }: CalendarListProps) {
  const { t } = useTranslation();
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  const range = format({ day: "numeric", month: "short" });
  const weekday = format({ weekday: "short" });

  return (
    <div data-calendar-list className="flex flex-col gap-4">
      {groups.map((group) => {
        const first = toUtcDate(group.days[0]);
        const last = toUtcDate(group.days[group.days.length - 1]);
        const title = t(`calendar.list.${group.kind}`, {
          range: group.days.length > 1 ? range.formatRange(first, last) : range.format(first),
        });
        return (
          <section key={group.days[0]}>
            <h2 className="flex items-center gap-2 text-label font-extrabold uppercase text-ground-ink">
              <Rune name="gebo" size={14} tone="plain" />
              {title}
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </h2>
            <ul className="mt-2 rounded-[var(--radius-card)] border border-border bg-bg-elevated px-3">
              {group.days.map((iso) => {
                const day = chipsOf(iso);
                const foreign = foreignOf(iso);
                const response = responses[iso];
                // A dashed «?» for a day still to answer.
                const kind = response ? ANSWER[response] : "T";
                const nothing = day.sessions.length + day.chips.length + foreign.length === 0;
                return (
                  <li key={iso} className="border-b-[1px] border-border last:border-b-0">
                    <button
                      type="button"
                      onClick={() => onSelect(iso)}
                      aria-haspopup="dialog"
                      data-day={iso}
                      className="flex min-h-[64px] w-full items-center gap-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <span className="flex w-11 shrink-0 flex-col items-center">
                        <span className="text-label font-bold uppercase text-ink-muted">{weekday.format(toUtcDate(iso))}</span>
                        <span className="font-display text-section font-semibold text-ink">{Number(iso.slice(8))}</span>
                      </span>
                      {/* Seals on their own line, the state pills in columns under them. */}
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        {nothing ? <span className="text-help text-ink-muted">{emptyLine()}</span> : null}
                        {day.sessions.length + foreign.length > 0 ? (
                          <span className="flex flex-wrap gap-1.5">
                            <DayContent day={{ sessions: day.sessions, chips: [] }} foreign={foreign} alwaysTime />
                          </span>
                        ) : null}
                        {day.chips.length > 0 ? (
                          <span className={PILL_GRID}>
                            <DayContent day={{ sessions: [], chips: day.chips }} foreign={[]} />
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border ${
                          response ? "border-solid" : "border-dashed"
                        } border-current ${STATUS_TEXT_CLASS[kind]}`}
                      >
                        <StatusIcon kind={kind} className="h-4 w-4" />
                        <span className="sr-only">
                          {response
                            ? t("calendar.list.yourAnswer", { answer: t(`calendar.viability.${kind}`) })
                            : t("calendar.list.unanswered")}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
