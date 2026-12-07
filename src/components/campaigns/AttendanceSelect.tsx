"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslation } from "react-i18next";

import Icon from "@/components/ui/Icon";
import type { Attendance } from "@/lib/campaignRequirements";

interface AttendanceSelectProps {
  campaignId: string;
  userId: string;
  /** The player's name, for the control's accessible name. */
  name: string;
  value: Attendance;
}

/** The pill's edge per state: shape and the words tell them apart, never a state colour. */
const LOOK: Record<Attendance, string> = {
  REQUIRED: "border-brand bg-brand-soft",
  REQUIRED_ONCE: "border-dashed border-brand bg-brand-soft",
  OPTIONAL_ONCE: "border-dashed border-ink-muted bg-bg-elevated",
  ALWAYS_OPTIONAL: "border-border bg-bg",
};

/**
 * A player's attendance on the players tab (RW-17): Imprescindible, Opcional esta vez or Siempre opcional and, for someone
 * always optional, Imprescindible esta vez. A native select that saves on change through `PUT /api/campaigns/[id]/players`
 * and refreshes the page; a refusal (the last required player…) is shown under it and the previous value stays.
 *
 * @param {AttendanceSelectProps} props
 * @returns {JSX.Element}
 */
export default function AttendanceSelect({ campaignId, userId, name, value }: AttendanceSelectProps) {
  const { t } = useTranslation();
  const router = useRouter();
  // The choice made, shown while it is saved and until the refreshed page brings it back (no flash of the old value).
  const [choice, setChoice] = useState<Attendance>(value);
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const alwaysOptional = value === "ALWAYS_OPTIONAL" || value === "REQUIRED_ONCE";
  const options: Attendance[] = alwaysOptional
    ? ["REQUIRED", "OPTIONAL_ONCE", "ALWAYS_OPTIONAL", "REQUIRED_ONCE"]
    : ["REQUIRED", "OPTIONAL_ONCE", "ALWAYS_OPTIONAL"];

  /** Saves the chosen state. */
  async function save(attendance: Attendance) {
    setChoice(attendance);
    setSaving(true);
    setErrorKey(null);
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/players`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, attendance }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "campaigns.errors.unknown");
        return;
      }
      startRefresh(() => router.refresh());
    } catch {
      setErrorKey("campaigns.errors.unknown");
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || refreshing;
  const shown = busy ? choice : value;

  return (
    <div className="flex flex-col items-start gap-1">
      <span className="relative inline-flex items-center">
        <select
          aria-label={t("campaigns.players.attendanceOf", { name })}
          value={shown}
          disabled={busy}
          onChange={(event) => void save(event.target.value as Attendance)}
          className={`min-h-[44px] cursor-pointer appearance-none rounded-full border pl-4 pr-9 text-ui font-semibold text-ink focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60 ${LOOK[shown]}`}
        >
          {options.map((option) => (
            <option key={option} value={option} className="bg-bg-elevated text-ink">
              {t(`campaigns.players.attendance.${option}`)}
            </option>
          ))}
        </select>
        <Icon name="chevron-down" className="pointer-events-none absolute right-3 h-4 w-4 text-ink" />
      </span>
      {errorKey ? (
        <p role="alert" className="text-help text-n">
          {t(errorKey)}
        </p>
      ) : null}
    </div>
  );
}
