"use client";

import { useMemo } from "react";
import { useTranslation } from "react-i18next";

/** The month and year a character has been at the table since, as the form holds them. */
export type StartedSince = { month: number; year: string };

/**
 * The form value for the current month (the default of a new character).
 *
 * @returns {StartedSince} This month and this year.
 */
export function currentStartedSince(): StartedSince {
  const now = new Date();
  return { month: now.getMonth() + 1, year: String(now.getFullYear()) };
}

/**
 * The form value for a stored "YYYY-MM".
 *
 * @param {string} month - "YYYY-MM".
 * @returns {StartedSince} Its month and year.
 */
export function startedSinceOf(month: string): StartedSince {
  const [year, monthNumber] = month.split("-");
  return { month: Number(monthNumber), year };
}

/**
 * The "YYYY-MM" the form holds.
 *
 * @param {StartedSince} value - The form value.
 * @returns {string} "YYYY-MM", or the raw year if it is not four digits (the API refuses it with its own message).
 */
export function toStartedMonth({ month, year }: StartedSince): string {
  return `${year.trim()}-${String(month).padStart(2, "0")}`;
}

interface StartedSinceFieldProps {
  /** Prefix for the control ids. */
  id: string;
  value: StartedSince;
  onChange: (value: StartedSince) => void;
  /** Translated error to show under the field. */
  error?: string | null;
  /** The control's class (shared with the form's other inputs). */
  fieldClass: string;
}

/**
 * "En la mesa desde": a month (names in the viewer's language) and a year,
 * for the month a character has been at the table since. Two plain controls
 * rather than `<input type="month">`, which several desktop browsers do not show.
 *
 * @param {StartedSinceFieldProps} props
 * @returns {JSX.Element}
 */
export default function StartedSinceField({ id, value, onChange, error, fieldClass }: StartedSinceFieldProps) {
  const { t, i18n } = useTranslation();
  const months = useMemo(() => {
    const format = new Intl.DateTimeFormat(i18n.language, { month: "long", timeZone: "UTC" });
    return Array.from({ length: 12 }, (_, index) => format.format(new Date(Date.UTC(2000, index, 1, 12))));
  }, [i18n.language]);

  return (
    <fieldset className="flex flex-col gap-1.5" aria-describedby={`${id}-hint`}>
      <legend className="mb-1.5 text-sm font-medium text-ink">{t("characters.form.startedLabel")}</legend>
      <div className="flex gap-2">
        <select
          aria-label={t("characters.form.startedMonth")}
          value={value.month}
          onChange={(e) => onChange({ ...value, month: Number(e.target.value) })}
          className={`${fieldClass} flex-1 capitalize`}
        >
          {months.map((name, index) => (
            <option key={name} value={index + 1}>
              {name}
            </option>
          ))}
        </select>
        <input
          aria-label={t("characters.form.startedYear")}
          type="number"
          inputMode="numeric"
          // No min/max: the browser's own bubble would hide our translated message ("not in the future").
          value={value.year}
          onChange={(e) => onChange({ ...value, year: e.target.value })}
          aria-invalid={error ? true : undefined}
          className={`${fieldClass} w-28`}
        />
      </div>
      <p id={`${id}-hint`} className="text-sm text-ink-muted">
        {t("characters.form.startedHint")}
      </p>
      {error ? (
        <p className="text-sm text-n" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
