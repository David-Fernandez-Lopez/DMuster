"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import StatusPill from "@/components/date/StatusPill";
import StatusIcon from "@/components/status/StatusIcon";
import type { PlayerDayStatus } from "@/lib/calendarService";
import { isAvailableResponse, type Viability } from "@/lib/viability";
import Icon from "@/components/ui/Icon";

/** Duration preloaded once a start time is set, per the locked #21/#22 decision. */
const DEFAULT_DURATION_MINUTES = 240;

/** The override form's local state machine. */
type Step = "closed" | "warning" | "time";

interface ForceSessionFormProps {
  /** The campaign being force-confirmed. */
  campaignId: string;
  /** The day being confirmed, "YYYY-MM-DD". */
  date: string;
  /** Every member of the campaign with their response for this day. */
  players: PlayerDayStatus[];
  /** The confirming DM's id — always selected and locked in the checklist. */
  currentUserId: string;
  /** The campaign's (non-viable) tier for this day — `B` explains the block as busy members. */
  viability: Viability;
  /**
   * Whether the day is judged by something other than "everyone": the
   * campaign's requirements governing it (roadmap #25), or optional players
   * (roadmap #25.2).
   */
  hasRequirements: boolean;
}

/**
 * The master-override flow (roadmap #22): confirming a session on a
 * non-viable (neither `S` nor `O`) day. Collapsed, a single warning-styled "Forzar partida" trigger (visually
 * distinct from `ConfirmSessionForm`'s primary confirm button) sits under the
 * "not viable" note — the busy variant when the day is `B` (members already
 * playing another campaign's session that day are what blocks it), the
 * requirements variant when the campaign's custom requirements (roadmap #25)
 * govern the day. Tapping it opens a two-step panel: a warning
 * naming who is busy elsewhere, who said No and who hasn't answered, plus a
 * checklist of every member (prechecked Sí/Sí (Online)/Tal vez, the confirming
 * DM's own row locked, busy members unchecked and disabled since the server
 * would refuse them as a conflict); then the same optional start time +
 * duration fields as `ConfirmSessionForm`. When the confirming DM is the one
 * busy elsewhere the trigger is replaced by an explanation: the DM must attend,
 * so no attendee set could pass. Submits `POST /api/sessions` with the chosen
 * `attendeeIds` and refreshes on success. A blocked confirmation (e.g. a
 * conflicting campaign) renders its translated, interpolated error inline.
 *
 * @param {ForceSessionFormProps} props
 * @returns {JSX.Element}
 */
export default function ForceSessionForm({
  campaignId,
  date,
  players,
  currentUserId,
  viability,
  hasRequirements,
}: ForceSessionFormProps) {
  const { t } = useTranslation();
  const router = useRouter();

  const [step, setStep] = useState<Step>("closed");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [startTime, setStartTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(DEFAULT_DURATION_MINUTES);
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorParams, setErrorParams] = useState<
    Record<string, string> | undefined
  >();

  // Members already playing another campaign's session that day: never
  // selectable, since the server rejects them as a shared-attendee conflict.
  const busyPlayers = players.filter((player) => player.busyIn);
  const busyIds = new Set(busyPlayers.map((player) => player.userId));
  const dmBusy =
    players.find((player) => player.userId === currentUserId)?.busyIn ?? null;

  /**
   * Opens the warning step, preselecting Sí/Sí (Online)/Tal vez plus the
   * confirming DM, and leaving out anyone busy in another campaign's session.
   */
  function openWarning() {
    const preselected = new Set(
      players
        .filter(
          (player) =>
            !player.busyIn &&
            (isAvailableResponse(player.status) || player.status === "MAYBE"),
        )
        .map((player) => player.userId),
    );
    preselected.add(currentUserId);
    setSelected(preselected);
    setErrorKey(null);
    setErrorParams(undefined);
    setStep("warning");
  }

  /**
   * Toggles one member's selection; the confirming DM's own row is locked and
   * busy members cannot be selected.
   */
  function toggleAttendee(userId: string) {
    if (userId === currentUserId || busyIds.has(userId)) {
      return;
    }
    const next = new Set(selected);
    if (next.has(userId)) {
      next.delete(userId);
    } else {
      next.add(userId);
    }
    setSelected(next);
  }

  /**
   * Submits the override confirmation with the current attendee selection
   * and time fields, then collapses and refreshes on success.
   */
  async function handleSubmit() {
    setIsPending(true);
    setErrorKey(null);
    setErrorParams(undefined);

    const timeFields =
      startTime === ""
        ? { startTime: null, durationMinutes: null }
        : { startTime, durationMinutes };

    try {
      const response = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          date,
          ...timeFields,
          attendeeIds: [...selected],
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "sessions.errors.unknown");
        setErrorParams(body?.params);
        return;
      }

      setStep("closed");
      router.refresh();
    } catch {
      setErrorKey("sessions.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  if (dmBusy) {
    return (
      <p className="text-help text-n">
        {t("sessions.forceBlockedDmBusy", { campaign: dmBusy.campaignName })}
      </p>
    );
  }

  if (step === "closed") {
    return (
      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={openWarning}
          className="btn btn-maybe min-h-[44px] w-full text-ui font-semibold"
        >
          {t("sessions.force")}
        </button>
        <p className="text-help text-ink-muted">
          {t(
            viability === "B"
              ? "sessions.notViableBusy"
              : hasRequirements
                ? "sessions.notViableRequirements"
                : "sessions.notViable",
          )}
        </p>
      </div>
    );
  }

  if (step === "warning") {
    // Busy members get their own line; listing them again under No or
    // pending would only repeat them.
    const noPlayers = players.filter(
      (player) => !player.busyIn && player.status === "NO",
    );
    const pendingPlayers = players.filter(
      (player) => !player.busyIn && player.status === null,
    );

    return (
      <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-bg p-3">
        {busyPlayers.length > 0 ? (
          <p className="flex items-start gap-1.5 text-ui text-b">
            <StatusIcon kind="B" className="mt-0.5 h-4 w-4" />
            {t("sessions.forceWarningBusy", {
              players: busyPlayers
                .map((player) => `${player.name} (${player.busyIn?.campaignTag})`)
                .join(", "),
            })}
          </p>
        ) : null}
        {noPlayers.length > 0 ? (
          <p className="flex items-start gap-1.5 text-ui text-n">
            <StatusIcon kind="N" className="mt-0.5 h-4 w-4" />
            {t("sessions.forceWarning", {
              players: noPlayers.map((player) => player.name).join(", "),
            })}
          </p>
        ) : null}
        {pendingPlayers.length > 0 ? (
          <p className="flex items-start gap-1.5 text-ui text-t">
            <StatusIcon kind="T" className="mt-0.5 h-4 w-4" />
            {t("sessions.forceWarningPending", {
              players: pendingPlayers.map((player) => player.name).join(", "),
            })}
          </p>
        ) : null}

        <p className="text-help font-semibold uppercase tracking-wide text-ink-muted">
          {t("sessions.selectAttendees")}
        </p>
        <div className="flex flex-col">
          {players.map((player) => {
            const isSelected = selected.has(player.userId);
            const isLocked = player.userId === currentUserId;
            const isBusy = busyIds.has(player.userId);
            return (
              <button
                key={player.userId}
                type="button"
                onClick={() => toggleAttendee(player.userId)}
                disabled={isLocked || isBusy}
                aria-pressed={isSelected}
                className={`flex min-h-[44px] w-full items-center gap-2 rounded-[var(--radius-control)] px-2 text-left text-ui text-ink transition-colors hover:bg-brand-soft disabled:cursor-default disabled:hover:bg-transparent ${
                  isBusy ? "opacity-60" : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[var(--radius-cell)] border text-label leading-none ${
                    isSelected
                      ? "border-brand bg-brand text-bg-elevated"
                      : "border-border"
                  }`}
                >
                  {isSelected ? <Icon name="check" className="h-3 w-3" /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate">{player.name}</span>
                {isBusy ? (
                  <StatusPill status={player.status} busyIn={player.busyIn} />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStep("time")}
            className="btn btn-primary min-h-[44px] flex-1 text-ui font-semibold"
          >
            {t("common.continue")}
          </button>
          <button
            type="button"
            onClick={() => setStep("closed")}
            className="btn btn-secondary min-h-[44px] px-3 text-ui font-semibold"
          >
            {t("common.cancel")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-bg p-3">
      <label className="flex flex-col gap-1 text-help font-semibold text-ink-muted">
        {t("sessions.startTime")}
        <input
          type="time"
          value={startTime}
          onChange={(event) => setStartTime(event.target.value)}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg-elevated px-2 text-ui text-ink"
        />
      </label>

      {startTime !== "" ? (
        <label className="flex flex-col gap-1 text-help font-semibold text-ink-muted">
          {t("sessions.duration")}
          <span className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={1440}
              step={30}
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(Number(event.target.value))}
              className="min-h-[44px] w-24 rounded-[var(--radius-control)] border border-border bg-bg-elevated px-2 text-ui text-ink"
            />
            <span className="text-ui font-normal text-ink-muted">
              {t("sessions.durationUnit")}
            </span>
          </span>
        </label>
      ) : null}

      <div className="mt-1 flex items-center gap-2">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isPending}
          className="btn btn-maybe min-h-[44px] flex-1 text-ui font-semibold disabled:opacity-60"
        >
          {isPending ? t("common.loading") : t("sessions.force")}
        </button>
        <button
          type="button"
          onClick={() => setStep("warning")}
          disabled={isPending}
          className="btn btn-secondary min-h-[44px] px-3 text-ui font-semibold disabled:opacity-60"
        >
          {t("common.back")}
        </button>
      </div>

      {errorKey ? (
        <p className="text-ui text-n" role="alert">
          {t(errorKey, errorParams)}
        </p>
      ) : null}
    </div>
  );
}
