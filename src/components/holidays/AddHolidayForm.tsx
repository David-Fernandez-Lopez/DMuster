"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import SegmentedControl from "@/components/ui/SegmentedControl";
import { isRegularPlayDay, toUtcDate } from "@/lib/date";
import { daysIn, MAX_RANGE_DAYS, rangeSummary } from "@/lib/holidayRange";
import { MAX_HOLIDAY_NAME_LENGTH } from "@/lib/validation/holiday";

const INPUT =
  "min-h-[44px] w-full min-w-0 rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui text-ink";

interface AddHolidayFormProps {
  /** The days already stored, so a range only counts what it would add. */
  holidayDates: string[];
}

/**
 * «Añadir festivo» (RW-25): one day, or a range of which only the Monday–Thursday days are stored (the others are always
 * playable) unless it has a name (RW-31): a named day or range stores every day, the Friday to Sunday ones only to carry
 * the name. For a range it says which days become playable and which only get the name, and the button counts them. A Friday
 * to Sunday on its own waits for a name. A refused add (a duplicate, an invalid date) shows the API's reason and keeps what
 * was typed.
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
  const [name, setName] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const isRange = mode === "range";
  const filled = isRange ? from !== "" && to !== "" : date !== "";
  const named = name.trim() !== "";
  const summary = rangeSummary(from, to, new Set(holidayDates), named);
  // A Friday to Sunday is playable anyway, so on its own it only makes sense with a name.
  const needsName = !isRange && date !== "" && isRegularPlayDay(date) && !named;
  const short = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short", timeZone: "UTC" });

  /** The line under a filled range: what it would add, or why it adds nothing. */
  function rangeNote(): string {
    if (from > to) return t("holidays.errors.rangeOrder");
    if (daysIn(from, to).length === 0) return t("holidays.errors.rangeTooLong", { count: MAX_RANGE_DAYS });
    const list = (days: string[]) => new Intl.ListFormat(i18n.language).format(days.map((day) => short.format(toUtcDate(day))));
    const parts: string[] = [];
    if (summary.toAdd.length === 0) {
      parts.push(t("holidays.range.nothing"));
    } else {
      if (summary.nameOnly.length > 0) parts.push(t("holidays.range.nameOnly", { count: summary.nameOnly.length, days: list(summary.nameOnly) }));
      if (summary.becomePlayable.length > 0) parts.push(t("holidays.range.adds", { count: summary.becomePlayable.length, days: list(summary.becomePlayable) }));
    }
    if (summary.coversPlayDays && !named) parts.push(t("holidays.range.playDays"));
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
        body: JSON.stringify({ ...(isRange ? { from, to } : { date }), ...(named ? { name: name.trim() } : {}) }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "holidays.errors.unknown");
        return;
      }

      setDate("");
      setFrom("");
      setTo("");
      setName("");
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
      <div className="min-w-0">
        <label htmlFor={`${id}-name`} className="mb-1 block text-ui font-semibold text-ink">
          {t("holidays.name")}
        </label>
        <input
          id={`${id}-name`}
          type="text"
          value={name}
          maxLength={MAX_HOLIDAY_NAME_LENGTH}
          placeholder={t("holidays.namePlaceholder")}
          onChange={(event) => {
            setErrorKey(null);
            setName(event.target.value);
          }}
          className={INPUT}
        />
      </div>
      {needsName ? (
        <p role="status" className="flex items-start gap-2 rounded-[var(--radius-control)] bg-brand-soft p-3 text-help text-ink">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
          {t("holidays.needsName")}
        </p>
      ) : null}
      {isRange && filled ? (
        <p role="status" className="flex items-start gap-2 rounded-[var(--radius-control)] bg-brand-soft p-3 text-help text-ink">
          <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
          {rangeNote()}
        </p>
      ) : null}
      <Button
        variant="primary"
        type="submit"
        disabled={isPending || !filled || needsName || (isRange && summary.toAdd.length === 0)}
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
