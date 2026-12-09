"use client";

import { useTranslation } from "react-i18next";

import { DEFAULT_SESSION_MINUTES, durationBetween, endTimeOf } from "@/lib/sessionTimes";

/** A session's start and end as the forms hold them: "HH:MM" each, or "" when not set. */
export type SessionTimesValue = { startTime: string; endTime: string };

interface SessionTimeFieldsProps {
  value: SessionTimesValue;
  onChange: (value: SessionTimesValue) => void;
  /** Disables the fields while a save is running. */
  disabled?: boolean;
  /** Background of the inputs, to match the surface the fields sit on. */
  inputClassName?: string;
}

/**
 * The «Hora de inicio» and «Hora de fin» of a session. Choosing a start fills the end four hours later; moving the
 * start afterwards moves the end with it, keeping the length; clearing the start clears both (an all-day session). An
 * end earlier than the start means the next day. The API still takes a duration: the forms turn the two times into it
 * with `durationBetween`.
 *
 * @param {SessionTimeFieldsProps} props
 * @returns {JSX.Element}
 */
export default function SessionTimeFields({
  value,
  onChange,
  disabled = false,
  inputClassName = "bg-bg-elevated",
}: SessionTimeFieldsProps) {
  const { t } = useTranslation();
  const input = `min-h-[44px] rounded-[var(--radius-control)] border border-border px-2 text-ui font-normal text-ink ${inputClassName}`;

  /**
   * Handles a new start: the end follows it with the same length, or four hours on when there was none.
   *
   * @param {string} startTime - The new start, "" when cleared.
   */
  function changeStart(startTime: string) {
    if (startTime === "") {
      onChange({ startTime: "", endTime: "" });
      return;
    }
    const length =
      value.startTime !== "" && value.endTime !== ""
        ? (durationBetween(value.startTime, value.endTime) ?? DEFAULT_SESSION_MINUTES)
        : DEFAULT_SESSION_MINUTES;
    onChange({ startTime, endTime: endTimeOf(startTime, length) });
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="flex flex-col gap-1 text-help font-semibold text-ink-muted">
        {t("sessions.startTime")}
        <input type="time" value={value.startTime} disabled={disabled} onChange={(e) => changeStart(e.target.value)} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-help font-semibold text-ink-muted">
        {t("sessions.endTime")}
        <input
          type="time"
          value={value.endTime}
          disabled={disabled || value.startTime === ""}
          onChange={(e) => onChange({ ...value, endTime: e.target.value })}
          className={`${input} disabled:opacity-60`}
        />
      </label>
    </div>
  );
}
