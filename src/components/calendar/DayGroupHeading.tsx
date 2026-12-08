import { useTranslation } from "react-i18next";

import Rune from "@/components/ui/Rune";
import type { DayGroup } from "@/lib/calendarView";
import { toUtcDate } from "@/lib/date";

/**
 * «Fin de semana · 4 – 6 dic» or «Festivo · 8 dic», with its rune and rule, over a group of days on the page ground. Used by the
 * calendar's list and «Mi disponibilidad».
 *
 * @param {object} props - Component props.
 * @param {DayGroup} props.group - The group.
 * @param {string} props.locale - Active locale.
 * @returns {JSX.Element}
 */
export default function DayGroupHeading({ group, locale }: { group: DayGroup; locale: string }) {
  const { t } = useTranslation();
  const format = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const first = toUtcDate(group.days[0]);
  const last = toUtcDate(group.days[group.days.length - 1]);

  return (
    <h2 className="flex items-center gap-2 text-label font-extrabold uppercase text-ground-ink">
      <Rune name="gebo" size={14} tone="plain" />
      {t(`calendar.list.${group.kind}`, {
        range: group.days.length > 1 ? format.formatRange(first, last) : format.format(first),
      })}
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </h2>
  );
}
