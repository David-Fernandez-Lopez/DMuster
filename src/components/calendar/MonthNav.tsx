import { addMonths, toUtcDate } from "@/lib/date";
import ButtonLink from "@/components/ui/ButtonLink";

type MonthNavProps = {
  /** The visible month, "YYYY-MM". */
  month: string;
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
 * Month selector on the calendar's wooden frame: `‹ Mes Año ›` and, from `md`, «Hoy» beside it (a phone has it with the other
 * controls). Navigation is via the `?month=YYYY-MM` search param (SSR, shareable).
 *
 * @param {MonthNavProps} props
 * @returns {JSX.Element}
 */
export default function MonthNav({ month, locale, prevLabel, nextLabel, todayLabel }: MonthNavProps) {
  const date = toUtcDate(`${month}-01`);
  const name = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(date);

  return (
    <div className="flex w-full items-center justify-between gap-1 md:w-auto md:justify-start md:gap-3">
      <ButtonLink variant="icon" icon="chevron-left" label={prevLabel} href={`/?month=${addMonths(month, -1)}`} />
      <p className="dm-wood-text min-w-0 text-center md:min-w-[11rem] font-display text-section font-semibold text-wood-ink">
        {name.charAt(0).toUpperCase() + name.slice(1)} <span className="text-card text-wood-muted">{month.slice(0, 4)}</span>
      </p>
      <ButtonLink variant="icon" icon="chevron-right" label={nextLabel} href={`/?month=${addMonths(month, 1)}`} />
      <ButtonLink variant="secondary" href="/" className="max-md:hidden">
        {todayLabel}
      </ButtonLink>
    </div>
  );
}
