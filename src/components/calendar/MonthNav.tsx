import Link from "next/link";

import { addMonths, toUtcDate } from "@/lib/date";
import Icon from "@/components/ui/Icon";

type MonthNavProps = {
  /** The visible month, "YYYY-MM". */
  month: string;
  /** The current (today's) month, "YYYY-MM", to gate the "today" shortcut. */
  currentMonth: string;
  /** Active locale for the month/year label. */
  locale: string;
  /** Accessible label for the previous-month arrow. */
  prevLabel: string;
  /** Accessible label for the next-month arrow. */
  nextLabel: string;
  /** Label for the "jump to current month" shortcut. */
  todayLabel: string;
};

/**
 * Month selector: `‹ Mes Año ›` with a shortcut back to the current month.
 * Navigation is via the `?month=YYYY-MM` search param (SSR, shareable). The
 * "today" shortcut links to `/` with no param so the page falls back to the
 * current month; it is simply omitted while already on that month. On mobile
 * the arrows row spans the full width (matching the calendar grid) with the
 * arrows hugging the edges and "Hoy" centered below; from `sm` up it collapses
 * back into a single compact, centered row.
 *
 * @param {MonthNavProps} props
 * @returns {JSX.Element}
 */
export default function MonthNav({
  month,
  currentMonth,
  locale,
  prevLabel,
  nextLabel,
  todayLabel,
}: MonthNavProps) {
  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcDate(`${month}-01`));
  const capitalizedLabel = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);

  const arrowClass =
    "btn btn-secondary min-h-[44px] min-w-[44px] text-ink";

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
      <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-center">
        <Link
          href={`/?month=${addMonths(month, -1)}`}
          aria-label={prevLabel}
          className={arrowClass}
        >
          <Icon name="chevron-left" className="h-5 w-5" />
        </Link>
        <span className="min-w-[10rem] text-center font-display text-card font-semibold text-ground-ink">
          {capitalizedLabel}
        </span>
        <Link
          href={`/?month=${addMonths(month, 1)}`}
          aria-label={nextLabel}
          className={arrowClass}
        >
          <Icon name="chevron-right" className="h-5 w-5" />
        </Link>
      </div>
      {month !== currentMonth ? (
        <Link
          href="/"
          className="btn btn-secondary min-h-[44px] px-3 text-ui font-semibold"
        >
          {todayLabel}
        </Link>
      ) : null}
    </div>
  );
}
