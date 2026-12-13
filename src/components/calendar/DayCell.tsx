import { useTranslation } from "react-i18next";

import DayContent, { PILL_GRID } from "@/components/calendar/DayContent";
import type { ForeignSessionDto } from "@/lib/calendarService";
import type { DayChips } from "@/lib/calendarView";

/** Pills a phone's cell has room for, session seals included. */
const MAX_PHONE_PILLS = 3;

/** Hides, on a phone, what does not fit in the room left (the index) for a group of pills. */
const PHONE_ROOM = [
  "max-md:hidden",
  "max-md:[&>*:nth-child(n+2)]:hidden",
  "max-md:[&>*:nth-child(n+3)]:hidden",
  "max-md:[&>*:nth-child(n+4)]:hidden",
];

type DayCellProps = {
  /** The cell's calendar day, "YYYY-MM-DD". */
  iso: string;
  /** Whether the day is playable (Friday, weekend or holiday): interactive if so. */
  eligible: boolean;
  holiday: boolean;
  /** The holiday's name, when it has one: shown on any day, also a Friday to Sunday (RW-31). */
  holidayName?: string | null;
  today: boolean;
  /** Whether the day belongs to an adjacent month. */
  outOfMonth: boolean;
  day: DayChips;
  foreign: ForeignSessionDto[];
  onSelect: (iso: string) => void;
};

/**
 * A day of the month (RW-20). An eligible one is a button that opens the day's panel; the others are plain, on the darker
 * ground. Days of other months are muted, today has a brand ring, and a holiday says so. A confirmed day keeps the
 * `day-confirmed` class, which the colour-blind modes outline.
 *
 * @param {DayCellProps} props
 * @returns {JSX.Element}
 */
export default function DayCell({ iso, eligible, holiday, holidayName = null, today, outOfMonth, day, foreign, onSelect }: DayCellProps) {
  const { t } = useTranslation();
  const className = [
    "flex min-h-[72px] min-w-0 flex-col items-start gap-1 p-0.5 text-left md:min-h-[120px] md:p-2",
    eligible && !outOfMonth ? "bg-bg-elevated" : "bg-bg",
    day.sessions.length > 0 ? "day-confirmed" : "",
    today ? "day-today border-2 border-brand" : "",
  ].join(" ");

  // Seals take their room first; the state pills get what is left.
  const seals = day.sessions.length + foreign.length;
  const room = Math.max(0, MAX_PHONE_PILLS - seals);
  const folded = Math.max(0, seals - MAX_PHONE_PILLS) + Math.max(0, day.chips.length - room);

  const content = (
    <>
      {/* Seals sit level with the number, at the right; they wrap under it where the cell is too narrow (a phone). */}
      <span className="flex min-h-[28px] w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className={`text-ui font-bold ${eligible && !outOfMonth ? "text-ink" : "text-ink-muted"}`}>
          {Number(iso.slice(8))}
        </span>
        {eligible ? (
          <span
            className={`ml-auto flex min-w-0 flex-wrap justify-end gap-1 ${PHONE_ROOM[MAX_PHONE_PILLS]}`}
            data-fairy-perch={seals > 0 ? `seals-${iso}` : undefined}
            data-fairy-perch-side={seals > 0 ? "top" : undefined}
          >
            <DayContent day={{ sessions: day.sessions, chips: [] }} foreign={foreign} />
          </span>
        ) : null}
      </span>
      {holiday || holidayName ? (
        <span data-holiday-name className="max-w-full truncate text-label font-bold text-ink-muted">
          {holidayName ?? t("calendar.holiday")}
        </span>
      ) : null}
      {eligible && day.chips.length > 0 ? (
        <span
          className={`${PILL_GRID} ${PHONE_ROOM[room]}`}
        >
          <DayContent day={{ sessions: [], chips: day.chips }} foreign={[]} />
        </span>
      ) : null}
      {eligible && folded > 0 ? (
        <span className="w-full text-center text-ui font-bold text-ink-muted md:hidden">
          <span aria-hidden="true">…</span>
          <span className="sr-only">{t("calendar.moreCampaigns", { count: folded })}</span>
        </span>
      ) : null}
    </>
  );

  return eligible ? (
    <button
      type="button"
      onClick={() => onSelect(iso)}
      aria-haspopup="dialog"
      data-day={iso}
      className={`${className} cursor-pointer hover:brightness-110 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand`}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}
