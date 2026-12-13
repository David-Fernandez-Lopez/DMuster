"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/ui/Button";
import SessionTimeFields, { type SessionTimesValue } from "./SessionTimeFields";
import { natSays } from "@/lib/fairy/quips";
import { durationBetween, endTimeOf } from "@/lib/sessionTimes";
import SessionPlaceFields, { type SessionPlaceValue } from "./SessionPlaceFields";
import type { SessionMode } from "@/generated/prisma/enums";

/** An existing session's editable time fields, switching the form to edit mode. */
type ExistingSession = {
  id: string;
  startTime: string | null;
  durationMinutes: number | null;
  mode: SessionMode | null;
  location: string | null;
};

interface ConfirmSessionFormProps {
  /** The campaign being confirmed. Unused in edit mode (the URL already scopes it). */
  campaignId: string;
  /** The day being confirmed, "YYYY-MM-DD". */
  date: string;
  /** When present, edits this session's time instead of confirming a new one. */
  session?: ExistingSession;
  /**
   * Who confirming will sign up, when that is not the whole campaign (optional
   * players or a minimum let a day be viable without everyone, roadmap #25).
   */
  attendeeNames?: string[];
  /** What the campaign's latest session said about how and where, to start from when confirming a new one (RW-30). */
  lastPlace?: { mode: SessionMode | null; location: string | null } | null;
}

/**
 * Inline confirm/edit form for a campaign's session on a day. Collapsed, it is
 * a single trigger button ("Confirmar partida", or "Editar partida" in edit
 * mode); tapping it reveals an optional start time and, once set, a duration
 * field preloaded with 240 minutes, then the mode and place (RW-30), which
 * start from the campaign's last session's when confirming. Submits `POST /api/sessions` to confirm a
 * new session, or `PUT /api/sessions/[id]` to edit an existing one's time —
 * clearing the time field turns a timed session back into an all-day one,
 * since the API treats both fields as a full replace. Refreshes on success so
 * the day modal reflects the change. A blocked confirmation (e.g. a
 * conflicting campaign) renders its translated, interpolated error inline.
 * When confirming will not sign up the whole campaign, the collapsed trigger
 * names who it will.
 *
 * @param {ConfirmSessionFormProps} props
 * @returns {JSX.Element}
 */
export default function ConfirmSessionForm({
  campaignId,
  date,
  session,
  attendeeNames,
  lastPlace,
}: ConfirmSessionFormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const isEditMode = session !== undefined;

  const [expanded, setExpanded] = useState(false);
  const [times, setTimes] = useState<SessionTimesValue>({
    startTime: session?.startTime ?? "",
    endTime: session?.startTime && session.durationMinutes ? endTimeOf(session.startTime, session.durationMinutes) : "",
  });
  const initial = session ?? lastPlace ?? null;
  const [place, setPlace] = useState<SessionPlaceValue>({
    mode: initial?.mode ?? null,
    location: initial?.location ?? "",
  });
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorParams, setErrorParams] = useState<
    Record<string, string> | undefined
  >();

  /**
   * Submits the confirm (POST) or edit (PUT) request with the current form
   * values, then collapses and refreshes on success. An empty time clears
   * duration too (the API rejects a duration without a start time).
   */
  async function handleSubmit() {
    setIsPending(true);
    setErrorKey(null);
    setErrorParams(undefined);

    const durationMinutes = times.startTime !== "" && times.endTime !== "" ? durationBetween(times.startTime, times.endTime) : null;
    if (times.startTime !== "" && times.endTime !== "" && durationMinutes === null) {
      setIsPending(false);
      setErrorKey("sessions.errors.sameEndTime");
      return;
    }
    const timeFields = {
      startTime: times.startTime === "" ? null : times.startTime,
      durationMinutes,
      mode: place.mode,
      location: place.location.trim() === "" ? null : place.location.trim(),
    };

    try {
      const response = isEditMode
        ? await fetch(`/api/sessions/${session.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(timeFields),
          })
        : await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ campaignId, date, ...timeFields }),
          });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "sessions.errors.unknown");
        setErrorParams(body?.params);
        return;
      }

      setExpanded(false);
      router.refresh();
      if (!isEditMode) natSays("sessionConfirmed");
    } catch {
      setErrorKey("sessions.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  if (!expanded) {
    return (
      <div className="flex flex-col gap-1">
        <Button variant={isEditMode ? "secondary" : "primary"} onClick={() => setExpanded(true)} className="w-full">
          {t(isEditMode ? "sessions.editSession" : "sessions.confirm")}
        </Button>
        {!isEditMode && attendeeNames ? (
          <p className="text-help text-ink-muted">
            {t("sessions.confirmAttendeesHint", { players: attendeeNames.join(", ") })}
          </p>
        ) : null}
        {errorKey ? (
          <p className="text-ui text-n" role="alert">
            {t(errorKey, errorParams)}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-bg p-3">
      <SessionTimeFields
        value={times}
        onChange={setTimes}
        disabled={isPending}
        inputClassName="bg-bg-elevated"
      />

      <SessionPlaceFields value={place} onChange={setPlace} disabled={isPending} />

      <div className="mt-1 flex items-center gap-2">
        <Button
          variant="primary"
          onClick={handleSubmit}
          disabled={isPending}
          className="flex-1"
        >
          {isPending ? t("common.loading") : t("common.save")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => setExpanded(false)}
          disabled={isPending}
        >
          {t("common.cancel")}
        </Button>
      </div>

      {errorKey ? (
        <p className="text-ui text-n" role="alert">
          {t(errorKey, errorParams)}
        </p>
      ) : null}
    </div>
  );
}
