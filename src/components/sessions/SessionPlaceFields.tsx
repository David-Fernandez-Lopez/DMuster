"use client";

import { useTranslation } from "react-i18next";

import type { SessionMode } from "@/generated/prisma/enums";
import SegmentedControl from "@/components/ui/SegmentedControl";
import { MAX_LOCATION_LENGTH } from "@/lib/validation/confirmedSession";
import { SESSION_MODES } from "@/lib/sessionPlace";

/** How and where a session is played, as the confirm and edit forms hold it (RW-30). */
export type SessionPlaceValue = { mode: SessionMode | null; location: string };

interface SessionPlaceFieldsProps {
  value: SessionPlaceValue;
  onChange: (value: SessionPlaceValue) => void;
  /** Disables the fields while a save is running. */
  disabled?: boolean;
}

/**
 * The «Modalidad» choice (Presencial, Online, Mixta) and the free «Lugar» line of a session. Both are
 * optional: pressing the chosen mode again clears it, and an empty place is not stored. Shared by the
 * confirm form, the edit form and the force dialog.
 *
 * @param {SessionPlaceFieldsProps} props
 * @returns {JSX.Element}
 */
export default function SessionPlaceFields({ value, onChange, disabled = false }: SessionPlaceFieldsProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-help font-semibold text-ink-muted">{t("sessions.mode.label")}</span>
        <SegmentedControl
          label={t("sessions.mode.label")}
          fill
          disabled={disabled}
          value={value.mode ?? ""}
          options={SESSION_MODES.map((mode) => ({ value: mode, label: t(`sessions.mode.${mode}`) }))}
          onChange={(mode) => onChange({ ...value, mode: mode === value.mode ? null : (mode as SessionMode) })}
        />
      </div>
      <label className="flex flex-col gap-1 text-help font-semibold text-ink-muted">
        {t("sessions.location")}
        <input
          type="text"
          value={value.location}
          maxLength={MAX_LOCATION_LENGTH}
          disabled={disabled}
          placeholder={t("sessions.locationPlaceholder")}
          onChange={(event) => onChange({ ...value, location: event.target.value })}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg-elevated px-2 text-ui font-normal text-ink placeholder:text-ink-muted"
        />
      </label>
    </>
  );
}
