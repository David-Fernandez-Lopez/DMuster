"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import SegmentedControl from "@/components/ui/SegmentedControl";
import { toUtcDate } from "@/lib/date";
import { HOLIDAY_NAMES } from "@/lib/holidayFlags";
import { daysIn, MAX_RANGE_DAYS, rangeSummary } from "@/lib/holidayRange";

const INPUT =
  "min-h-[44px] w-full min-w-0 rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui text-ink";

interface AddHolidayFormProps {
  /** The days already stored, so a range only counts what it would add. */
  holidayDates: string[];
}

/**
 * «Añadir festivo» (RW-25): one day, or a range of which only the Monday–Thursday days are stored (the others are always
 * playable); for a range it says which days become playable and the button counts them. A refused add (a Friday or weekend,
 * a duplicate, an invalid date) shows the API's reason and keeps what was typed. The name field waits for RW-31.
 *
 * @param {AddHolidayFormProps} props
 * @returns {JSX.Element}
 */
export default function AddHolidayForm({ holidayDates }: AddHolidayFormProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const id = useId();
  const [mode, setMode] = useState("day");
  const [date, setDate] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const isRange = mode === "range";
  const filled = isRange ? from !== "" && to !== "" : date !== "";
  const summary = rangeSummary(from, to, new Set(holidayDates));
  const short = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short", timeZone: "UTC" });

  /** The line under a filled range: what it would add, or why it adds nothing. */
  function rangeNote(): string {
    if (from > to) return t("holidays.errors.rangeOrder");
    if (daysIn(from, to).length === 0) return t("holidays.errors.rangeTooLong", { count: MAX_RANGE_DAYS });
    const parts: string[] = [];
    if (summary.toAdd.length > 0) {
      const days = new Intl.ListFormat(i18n.language).format(summary.toAdd.map((day) => short.format(toUtcDate(day))));
      parts.push(t("holidays.range.adds", { count: summary.toAdd.length, days }));
    } else {
      parts.push(t("holidays.range.nothing"));
    }
    if (summary.coversPlayDays) parts.push(t("holidays.range.playDays"));
    return parts.join(" ");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setErrorKey(null);

    try {
      const response = await fetch("/api/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isRange ? { from, to } : { date }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "holidays.errors.unknown");
        return;
      }

      setDate("");
      setFrom("");
      setTo("");
      router.refresh();
    } catch {
      setErrorKey("holidays.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  const field = (name: string, label: string, value: string, onChange: (value: string) => void, type = "date") => (
    <div className="min-w-0">
      <label htmlFor={`${id}-${name}`} className="mb-1 block text-ui font-semibold text-ink">
        {label}
      </label>
      <input
        id={`${id}-${name}`}
        type={type}
        value={value}
        onChange={(event) => {
          setErrorKey(null);
          onChange(event.target.value);
        }}
        className={INPUT}
      />
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      <h2 className="text-card font-bold text-ink">{t("holidays.add")}</h2>
      <SegmentedControl
        fill
        label={t("holidays.mode.label")}
        value={mode}
        onChange={(value) => {
          setErrorKey(null);
          setMode(value);
        }}
        options={[
          { value: "day", label: t("holidays.mode.day") },
          { value: "range", label: t("holidays.mode.range") },
        ]}
      />
      {isRange ? (
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          {field("from", t("holidays.from"), from, setFrom)}
          {field("to", t("holidays.to"), to, setTo)}
        </div>
      ) : (
        field("date", t("holidays.dateLabel"), date, setDate)
      )}
      {HOLIDAY_NAMES ? field("name", t("holidays.name"), "", () => {}, "text") : null}
      {isRange && filled ? (
        <p role="status" className="flex items-start gap-2 rounded-[var(--radius-control)] bg-brand-soft p-3 text-help text-ink">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
          {rangeNote()}
        </p>
      ) : null}
      <Button
        variant="primary"
        type="submit"
        disabled={isPending || !filled || (isRange && summary.toAdd.length === 0)}
        className="w-full"
      >
        {isPending
          ? t("common.loading")
          : isRange && summary.toAdd.length > 0
            ? t("holidays.addDays", { count: summary.toAdd.length })
            : t("holidays.add")}
      </Button>
      {errorKey ? (
        <p className="text-ui text-n" role="alert">
          {t(errorKey, { count: MAX_RANGE_DAYS })}
        </p>
      ) : null}
    </form>
  );
}
