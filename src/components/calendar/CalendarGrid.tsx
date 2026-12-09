import DayCell from "@/components/calendar/DayCell";
import type { ForeignSessionDto } from "@/lib/calendarService";
import type { DayChips } from "@/lib/calendarView";
import { isEligible, isRegularPlayDay, toUtcDate } from "@/lib/date";

type CalendarGridProps = {
  /** The visible month, "YYYY-MM". */
  month: string;
  /** Monday-first grid days from `monthGridDays(month)`. */
  days: string[];
  holidays: Set<string>;
  /** What each named holiday is called, by day (RW-31). */
  holidayNames: Record<string, string>;
  today: string;
  /** Active locale for the weekday headers. */
  locale: string;
  chipsOf: (iso: string) => DayChips;
  foreignOf: (iso: string) => ForeignSessionDto[];
  onSelect: (iso: string) => void;
};

/**
 * The seven-column month (RW-20), Monday first. The Monday to Thursday columns are narrow unless that column has a holiday in
 * view, so the days that can be played get the room.
 *
 * @param {CalendarGridProps} props
 * @returns {JSX.Element}
 */
export default function CalendarGrid({ month, days, holidays,
  holidayNames, today, locale, chipsOf, foreignOf, onSelect }: CalendarGridProps) {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const columns = Array.from({ length: 7 }, (_, column) => {
    const wide = column >= 4 || days.some((iso, index) => index % 7 === column && holidays.has(iso));
    return `minmax(0,${wide ? 2 : 1}fr)`;
  }).join(" ");

  return (
    <div
      data-month-grid
      style={{ gridTemplateColumns: columns }}
      className="grid gap-px overflow-hidden rounded-[var(--radius-control)] border border-border bg-border"
    >
      {days.slice(0, 7).map((iso) => (
        <div key={iso} className="bg-bg-elevated py-2 text-center text-label font-bold uppercase text-ink-muted">
          {weekday.format(toUtcDate(iso))}
        </div>
      ))}
      {days.map((iso) => (
        <DayCell
          key={iso}
          iso={iso}
          eligible={isEligible(iso, holidays)}
          holiday={holidays.has(iso) && !isRegularPlayDay(iso)}
          holidayName={holidayNames[iso] ?? null}
          today={iso === today}
          outOfMonth={!iso.startsWith(month)}
          day={chipsOf(iso)}
          foreign={foreignOf(iso)}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
