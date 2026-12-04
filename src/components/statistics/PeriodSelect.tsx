"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";

import { parsePeriod } from "@/lib/statistics/period";
import Icon from "@/components/ui/Icon";

interface PeriodSelectProps {
  /** Selectable periods, in display order. */
  periods: string[];
}

/**
 * Pill-shaped period selector shared by the three statistics tabs. The period
 * lives in the URL (`?period=`), so it survives tab changes and can be shared;
 * changing it navigates to the same page with the new value.
 *
 * @param {PeriodSelectProps} props - The selectable periods.
 * @returns {JSX.Element}
 */
export default function PeriodSelect({ periods }: PeriodSelectProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = parsePeriod(searchParams.get("period") ?? undefined);
  const options = periods.includes(current) ? periods : [...periods, current];

  /**
   * Label of one option: the translated word for the two named periods, the
   * year otherwise.
   *
   * @param {string} value - A period value.
   * @returns {string} The option label.
   */
  function labelOf(value: string): string {
    return value === "all" || value === "last12" ? t(`statistics.period.${value}`) : value;
  }

  return (
    <label className="relative flex items-center">
      <span className="sr-only">{t("statistics.period.label")}</span>
      <Icon name="calendar" className="pointer-events-none absolute left-[10px] h-4 w-4 text-brand" />
      <select
        value={current}
        onChange={(event) => router.push(`${pathname}?period=${event.target.value}`)}
        className="cursor-pointer appearance-none rounded-full border border-border bg-bg-elevated py-[7px] pl-[30px] pr-7 text-help font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {options.map((value) => (
          <option key={value} value={value}>
            {labelOf(value)}
          </option>
        ))}
      </select>
      <Icon name="chevron-down" className="pointer-events-none absolute right-3 h-4 w-4 text-ink-muted" />
    </label>
  );
}
