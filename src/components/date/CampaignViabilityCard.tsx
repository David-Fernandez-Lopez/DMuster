"use client";

import { useTranslation } from "react-i18next";

import CampaignBadge from "@/components/campaigns/CampaignBadge";
import PlayerStatusRow from "@/components/date/PlayerStatusRow";
import AttendeeControls, {
  type AttendeeListMember,
} from "@/components/sessions/AttendeeControls";
import CancelSessionButton from "@/components/sessions/CancelSessionButton";
import StatusIcon from "@/components/status/StatusIcon";
import ConfirmSessionForm from "@/components/sessions/ConfirmSessionForm";
import ForceSessionForm from "@/components/sessions/ForceSessionForm";
import SelfJoinButton from "@/components/sessions/SelfJoinButton";
import type { CampaignDayViability } from "@/lib/calendarService";
import { formatSessionTime } from "@/lib/sessionTime";
import {
  isAvailableResponse,
  isViable,
  type Viability,
} from "@/lib/viability";

interface CampaignViabilityCardProps {
  /** The selected day, "YYYY-MM-DD" — needed to confirm a new session. */
  date: string;
  /** One campaign's viability and per-member breakdown for the selected day. */
  campaign: CampaignDayViability;
  /** The logged-in user's id, to tell whether they are a DM of this campaign. */
  currentUserId: string;
}

/** Soft-pill classes + label key per viability tier. */
const VIABILITY_STYLE: Record<Viability, { className: string; labelKey: string }> =
  {
    S: { className: "bg-s-soft text-s", labelKey: "calendar.viability.S" },
    O: { className: "bg-o-soft text-o", labelKey: "calendar.viability.O" },
    N: { className: "bg-n-soft text-n", labelKey: "calendar.viability.N" },
    T: { className: "bg-t-soft text-t", labelKey: "calendar.viability.T" },
    B: { className: "bg-b-soft text-b", labelKey: "calendar.viability.B" },
  };

/**
 * Small checkmark badge marking a confirmed session, shown next to the
 * viability pill in the card summary.
 *
 * @returns {JSX.Element}
 */
function ConfirmedBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 text-brand">
      <path
        d="M5 13l4 4L19 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * A collapsible card for one of the user's campaigns inside the day modal. The
 * summary (always visible) shows the campaign name with its viability badge (Sí /
 * Sí (Online) / No / Tal vez), a checkmark when a session is confirmed, and a
 * chevron.
 * Expanding an **unconfirmed** day reveals the alphabetically ordered member
 * rows with each member's response (`PlayerStatusRow`) — or "Juega en AC" for
 * a member already playing another campaign's session that day — followed by either a
 * DM's confirm action (viable `S`/`O` day) or the master override, "Forzar
 * partida" (non-viable day, roadmap #22, `ForceSessionForm`). When some
 * players are optional — per the campaign's requirements governing the day
 * (roadmap #25) or for good (roadmap #25.2) — a line above the members names
 * who is required and the minimum number of players, and optional players
 * carry an "Opcional" badge. Expanding a
 * **confirmed** day skips that member list — it would just duplicate the
 * attendee list below — and shows the session block directly: its time
 * summary, the attendee list with add/remove controls for a DM
 * (`AttendeeControls`, roadmap #22, itself showing every member's answer), and
 * then either a DM's edit-time/cancel controls (roadmap #21) or — for a
 * non-attending member who answered Sí or Sí (Online) — "Sumarme a la partida"
 * (`SelfJoinButton`, roadmap #22), with the blocked case explained inline
 * instead of a disabled button. Built on native `<details>/<summary>` so it is
 * collapsed by default, accessible and keyboard-operable with no state. The
 * per-member ordering is decided upstream in `getCalendarViability`.
 *
 * @param {CampaignViabilityCardProps} props
 * @returns {JSX.Element}
 */
export default function CampaignViabilityCard({
  date,
  campaign,
  currentUserId,
}: CampaignViabilityCardProps) {
  const { t } = useTranslation();
  const style = VIABILITY_STYLE[campaign.viability];
  const viewerIsDm =
    campaign.players.find((player) => player.userId === currentUserId)
      ?.isDm ?? false;
  const { confirmedSession } = campaign;

  const attendeeIdSet = new Set(
    confirmedSession?.attendees.map((attendee) => attendee.userId) ?? [],
  );
  const attendeeMembers: AttendeeListMember[] = campaign.players.map((player) => ({
    ...player,
    isAttending: attendeeIdSet.has(player.userId),
  }));
  const unavailableAttendees = attendeeMembers.filter(
    (member) => member.isAttending && !isAvailableResponse(member.status),
  );

  // Optional players — for the next session (roadmap #25) or for good
  // (roadmap #25.2) — and a minimum explain why the day can be viable without
  // everyone: who is required (only worth naming when someone is optional) and
  // the minimum number of players.
  const hasOptionalPlayers = campaign.players.some((player) => player.isOptional);
  const requirementParts: string[] = [];
  const requiredNames = campaign.players
    .filter((player) => !player.isDm && !player.isOptional)
    .map((player) => player.name);
  if (hasOptionalPlayers && requiredNames.length > 0) {
    requirementParts.push(
      t("calendar.requirements.required", { players: requiredNames.join(", ") }),
    );
  }
  if (campaign.requirements && campaign.requirements.minPlayers !== null) {
    requirementParts.push(
      t("calendar.requirements.minPlayers", { count: campaign.requirements.minPlayers }),
    );
  }

  // Who a viable confirmation signs up: everyone who can play and is free.
  // Named only when that leaves someone out, which only optional players or a
  // minimum make possible.
  const confirmableNames = campaign.players
    .filter((player) => !player.busyIn && isAvailableResponse(player.status))
    .map((player) => player.name);

  return (
    <details
      className={`group rounded-[var(--radius-card)] border border-border ${confirmedSession ? "bg-brand-soft" : "bg-bg"}`}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 p-3 [&::-webkit-details-marker]:hidden">
        <CampaignBadge tag={campaign.tag} colorSlot={campaign.colorSlot} />
        <h3 className="min-w-0 flex-1 truncate font-display text-ui font-semibold text-ink">
          {campaign.name}
        </h3>
        {confirmedSession ? <ConfirmedBadgeIcon /> : null}
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-control)] px-2 py-0.5 text-help font-semibold ${style.className}`}
        >
          <StatusIcon kind={campaign.viability} className="h-3 w-3" />
          {t(style.labelKey)}
        </span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
        >
          <path
            d="m6 9 6 6 6-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </summary>

      <div className="flex flex-col gap-3 px-3 pb-3">
        {!confirmedSession && requirementParts.length > 0 ? (
          <p className="text-help text-ink-muted">{requirementParts.join(" · ")}</p>
        ) : null}

        {!confirmedSession ? (
          <div className="divide-y divide-border">
            {campaign.players.map((player) => (
              <PlayerStatusRow
                key={player.userId}
                name={player.name}
                isDm={player.isDm}
                isOptional={player.isOptional}
                status={player.status}
                busyIn={player.busyIn}
              />
            ))}
          </div>
        ) : null}

        {confirmedSession ? (
          <div className="flex flex-col gap-2">
            <p className="text-ui font-semibold text-brand">
              {t("sessions.confirmed")}
              {" — "}
              {formatSessionTime(confirmedSession, t)}
            </p>

            {/* Over the people actually playing, not over the whole campaign.
                Forcing a session is a supported move — the DM picks a subset
                and confirms a day that was never viable — so measuring the
                warning against every member meant every forced session carried
                one, naming precisely the people who had been left out on
                purpose. A warning that fires when nothing is wrong stops being
                read, and then it is not there for the case that matters: an
                attendee who changed their answer after the session was set. */}
            {unavailableAttendees.length > 0 ? (
              <p className="text-ui text-n">
                {t("sessions.warning.noLongerViable", {
                  players: unavailableAttendees.map((member) => member.name).join(", "),
                })}
              </p>
            ) : null}

            <AttendeeControls
              sessionId={confirmedSession.id}
              members={attendeeMembers}
              viewerIsDm={viewerIsDm}
            />

            {viewerIsDm ? (
              <div className="flex flex-col gap-2">
                <ConfirmSessionForm
                  campaignId={campaign.campaignId}
                  date={date}
                  session={{
                    id: confirmedSession.id,
                    startTime: confirmedSession.startTime,
                    durationMinutes: confirmedSession.durationMinutes,
                  }}
                />
                <CancelSessionButton
                  sessionId={confirmedSession.id}
                  members={campaign.players}
                />
              </div>
            ) : confirmedSession.viewerCanSelfJoin ? (
              <SelfJoinButton sessionId={confirmedSession.id} />
            ) : confirmedSession.viewerSelfJoinBlockedBy ? (
              <p className="text-help text-n">
                {t("sessions.selfJoinBlocked", {
                  campaign: confirmedSession.viewerSelfJoinBlockedBy,
                })}
              </p>
            ) : null}
          </div>
        ) : viewerIsDm ? (
          isViable(campaign.viability) ? (
            <ConfirmSessionForm
              campaignId={campaign.campaignId}
              date={date}
              attendeeNames={
                confirmableNames.length < campaign.players.length
                  ? confirmableNames
                  : undefined
              }
            />
          ) : (
            <ForceSessionForm
              campaignId={campaign.campaignId}
              date={date}
              players={campaign.players}
              currentUserId={currentUserId}
              viability={campaign.viability}
              hasRequirements={campaign.requirements !== null || hasOptionalPlayers}
            />
          )
        ) : null}
      </div>
    </details>
  );
}
