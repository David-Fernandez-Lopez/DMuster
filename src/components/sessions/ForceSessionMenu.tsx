"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import SessionTimeFields, { type SessionTimesValue } from "@/components/sessions/SessionTimeFields";
import { durationBetween } from "@/lib/sessionTimes";
import SessionPlaceFields, { type SessionPlaceValue } from "@/components/sessions/SessionPlaceFields";
import type { SessionMode } from "@/generated/prisma/enums";
import StatusPill from "@/components/date/StatusPill";
import StatusIcon from "@/components/status/StatusIcon";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Icon from "@/components/ui/Icon";
import Menu from "@/components/ui/Menu";
import type { PlayerDayStatus } from "@/lib/calendarService";
import { toUtcDate } from "@/lib/date";
import { natSays } from "@/lib/fairy/quips";
import { isAvailableResponse, type Viability } from "@/lib/viability";

interface ForceSessionMenuProps {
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
  /** What the campaign's latest session said about how and where, to start from (RW-30). */
  lastPlace?: { mode: SessionMode | null; location: string | null } | null;
}

/**
 * The master-override flow (roadmap #22) behind a ⋯ menu (RW-11): confirming a session on a non-viable
 * (neither `S` nor `O`) day. Collapsed, the note says why the day is not viable — the busy variant when the
 * day is `B` (members already playing another campaign's session that day), the requirements variant when
 * the campaign's custom requirements (roadmap #25) govern it — and a ⋯ menu offers «Forzar partida». It
 * opens one `ConfirmDialog` holding everything the old three-step panel did: who is busy elsewhere, who said
 * No and who hasn't answered, the checklist of members (prechecked Sí/Sí (Online)/Tal vez, the confirming
 * DM is not listed: they always attend; busy members unchecked and disabled since the server would refuse
 * them as a conflict), the optional start and end time, and the mode and place. When the confirming DM is the one busy elsewhere the
 * menu is replaced by an explanation: the DM must attend, so no attendee set could pass. Submits
 * `POST /api/sessions` with the chosen `attendeeIds`; a blocked confirmation (e.g. a conflicting campaign)
 * renders its translated, interpolated error inside the dialog.
 *
 * @param {ForceSessionMenuProps} props
 * @returns {JSX.Element}
 */
export default function ForceSessionMenu({
  campaignId,
  date,
  players,
  currentUserId,
  viability,
  hasRequirements,
  lastPlace,
}: ForceSessionMenuProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [times, setTimes] = useState<SessionTimesValue>({ startTime: "", endTime: "" });
  const [place, setPlace] = useState<SessionPlaceValue>({
    mode: lastPlace?.mode ?? null,
    location: lastPlace?.location ?? "",
  });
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
   * Opens the dialog, preselecting Sí/Sí (Online)/Tal vez plus the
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
    setOpen(true);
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

      setOpen(false);
      router.refresh();
      natSays("sessionForced");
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

  // Busy members get their own line; listing them again under No or pending would only repeat them.
  const noPlayers = players.filter((player) => !player.busyIn && player.status === "NO");
  const pendingPlayers = players.filter((player) => !player.busyIn && player.status === null);
  const dateLabel = new Intl.DateTimeFormat(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(toUtcDate(date));

  return (
    <div className="flex items-start gap-2">
      <p className="min-w-0 flex-1 pt-3 text-help text-ink-muted">
        {t(
          viability === "B"
            ? "sessions.notViableBusy"
            : hasRequirements
              ? "sessions.notViableRequirements"
              : "sessions.notViable",
        )}
      </p>
      <Menu
        label={t("menu.force")}
        items={[{ label: t("confirm.forceSession.action"), destructive: true, onSelect: openWarning }]}
        className="shrink-0"
      />

      <ConfirmDialog
        open={open}
        title={t("confirm.forceSession.title", { date: dateLabel })}
        impact={t("confirm.forceSession.impact")}
        confirmLabel={t("confirm.forceSession.action")}
        onConfirm={handleSubmit}
        onCancel={() => setOpen(false)}
        pending={isPending}
        error={errorKey ? String(t(errorKey, errorParams)) : null}
      >
        {busyPlayers.length > 0 ? (
          <p className="flex items-start gap-1.5 text-ui text-b">
            <StatusIcon kind="B" className="mt-0.5 h-4 w-4 shrink-0" />
            {t("sessions.forceWarningBusy", {
              players: busyPlayers
                .map((player) => `${player.name} (${player.busyIn?.campaignTag})`)
                .join(", "),
            })}
          </p>
        ) : null}
        {noPlayers.length > 0 ? (
          <p className="flex items-start gap-1.5 text-ui text-n">
            <StatusIcon kind="N" className="mt-0.5 h-4 w-4 shrink-0" />
            {t("sessions.forceWarning", {
              players: noPlayers.map((player) => player.name).join(", "),
            })}
          </p>
        ) : null}
        {pendingPlayers.length > 0 ? (
          <p className="flex items-start gap-1.5 text-ui text-t">
            <StatusIcon kind="T" className="mt-0.5 h-4 w-4 shrink-0" />
            {t("sessions.forceWarningPending", {
              players: pendingPlayers.map((player) => player.name).join(", "),
            })}
          </p>
        ) : null}

        <p className="text-help font-semibold uppercase tracking-wide text-ink-muted">
          {t("sessions.selectAttendees")}
        </p>
        <div className="flex flex-col">
          {players.filter((player) => player.userId !== currentUserId).map((player) => {
            const isSelected = selected.has(player.userId);
            const isBusy = busyIds.has(player.userId);
            return (
              <button
                key={player.userId}
                type="button"
                onClick={() => toggleAttendee(player.userId)}
                disabled={isBusy || isPending}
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

        <SessionTimeFields
          value={times}
          onChange={setTimes}
          disabled={isPending}
          inputClassName="bg"
        />

        <SessionPlaceFields value={place} onChange={setPlace} disabled={isPending} />
      </ConfirmDialog>
    </div>
  );
}
