"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import CampaignBadge from "@/components/ui/CampaignBadge";
import SessionSeal from "@/components/ui/SessionSeal";
import PlayerStatusRow from "@/components/date/PlayerStatusRow";
import AttendeeControls, {
  type AttendeeListMember,
} from "@/components/sessions/AttendeeControls";
import CancelSessionMenu from "@/components/sessions/CancelSessionMenu";
import StatusIcon from "@/components/status/StatusIcon";
import ConfirmSessionForm from "@/components/sessions/ConfirmSessionForm";
import ForceSessionMenu from "@/components/sessions/ForceSessionMenu";
import SelfJoinButton from "@/components/sessions/SelfJoinButton";
import SessionPlaceLine from "@/components/sessions/SessionPlaceLine";
import Icon from "@/components/ui/Icon";
import type { CampaignDayViability } from "@/lib/calendarService";
import { attendanceLine, sessionRange } from "@/lib/campaignSummary";
import { runsCampaign } from "@/lib/dayPanel";
import { isAvailableResponse, isViable, type Viability } from "@/lib/viability";

interface CampaignViabilityCardProps {
  /** The selected day, "YYYY-MM-DD" — needed to confirm a new session. */
  date: string;
  /** One campaign's viability and per-member breakdown for the selected day. */
  campaign: CampaignDayViability;
  /** The logged-in user's id, to tell whether they are a DM of this campaign. */
  currentUserId: string;
  /** Whether it starts unfolded. */
  defaultOpen?: boolean;
}

/** Soft fill of the state pill; its text stays in ink. */
const VIABILITY_FILL: Record<Viability, string> = {
  S: "bg-s-soft",
  O: "bg-o-soft",
  N: "bg-n-soft",
  T: "bg-t-soft",
  B: "bg-b-soft",
};

/**
 * One of the user's campaigns inside the day's panel (RW-21), on a native `<details>`. The summary has the campaign's badge
 * and name, for its master «necesitas X de Y», and either the state or, once confirmed, the seal (never both ticks).
 *
 * Unconfirmed, it lists the members with their answers and, for a master, «Confirmar partida» on a viable day or «Forzar
 * partida» in the ⋯ menu otherwise. Confirmed, it shows start and end, the line of who plays, who said No and who has not
 * answered, a warning if someone playing can no longer make it, the attendee list folded away, and the master's edit and
 * cancel or the player's «Apuntarme». Every card links to its campaign.
 *
 * @param {CampaignViabilityCardProps} props
 * @returns {JSX.Element}
 */
export default function CampaignViabilityCard({
  date,
  campaign,
  currentUserId,
  defaultOpen = false,
}: CampaignViabilityCardProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen);
  const viewerIsDm = runsCampaign(campaign, currentUserId);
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

  const players = campaign.players.filter((player) => !player.isDm);
  const hasOptionalPlayers = players.some((player) => player.isOptional);
  const minPlayers = campaign.requirements?.minPlayers ?? null;
  const need = [
    t("calendar.panel.need", {
      required: players.filter((player) => !player.isOptional).length,
      total: players.length,
    }),
    minPlayers === null ? null : t("campaigns.summary.minimum", { count: minPlayers }),
  ]
    .filter(Boolean)
    .join(" · ");

  // Who a viable confirmation signs up: everyone who can play and is free.
  // Named only when that leaves someone out, which only optional players or a
  // minimum make possible.
  const confirmableNames = campaign.players
    .filter((player) => !player.busyIn && isAvailableResponse(player.status))
    .map((player) => player.name);

  return (
    <details
      data-campaign-card={campaign.campaignId}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className={`group/card rounded-[var(--radius-card)] border border-border ${confirmedSession ? "bg-brand-soft" : "bg-bg"}`}
    >
      <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
        <CampaignBadge shape="circle" tag={campaign.tag} colorSlot={campaign.colorSlot} />
        <span className="min-w-0 flex-1">
          <h3 className="break-words text-ui font-bold text-ink">{campaign.name}</h3>
          {viewerIsDm && !confirmedSession && players.length > 0 ? (
            <span className="block text-help text-ink-muted">{need}</span>
          ) : null}
        </span>
        {confirmedSession ? (
          <SessionSeal compact label={t("sessions.confirmed")} />
        ) : (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-control)] px-2 py-0.5 text-help font-semibold text-ink ${VIABILITY_FILL[campaign.viability]}`}
          >
            <StatusIcon kind={campaign.viability} className="h-3 w-3" />
            {t(`calendar.panel.state.${campaign.viability}`)}
          </span>
        )}
        <Icon name="chevron-down" className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open/card:rotate-180" />
      </summary>

      <div className="flex flex-col gap-3 px-3 pb-3">
        {confirmedSession ? (
          <div className="flex flex-col gap-2">
            <SessionSeal label={t("sessions.confirmed")} time={sessionRange(confirmedSession, t)} className="self-start" />
            <SessionPlaceLine session={confirmedSession} className="text-help text-ink" />
            <p className="text-help text-ink">{attendanceLine(attendeeMembers, t)}</p>

            {/* Over the people actually playing, not over the whole campaign.
                Forcing a session is a supported move — the DM picks a subset
                and confirms a day that was never viable — so measuring the
                warning against every member meant every forced session carried
                one, naming precisely the people who had been left out on
                purpose. A warning that fires when nothing is wrong stops being
                read, and then it is not there for the case that matters: an
                attendee who changed their answer after the session was set. */}
            {unavailableAttendees.length > 0 ? (
              <p className="flex items-start gap-1.5 text-ui text-ink">
                <StatusIcon kind="N" className="mt-1 h-4 w-4 shrink-0 text-n" />
                {t("sessions.warning.noLongerViable", {
                  players: unavailableAttendees.map((member) => member.name).join(", "),
                })}
              </p>
            ) : null}

            <details className="group/list rounded-[var(--radius-control)] border border-border bg-bg-elevated px-3">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-ui font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {t(viewerIsDm ? "calendar.panel.manageAttendees" : "calendar.panel.seeAttendees")}
                <Icon name="chevron-down" className="h-4 w-4 text-ink-muted transition-transform group-open/list:rotate-180" />
              </summary>
              <div className="pb-2">
                <AttendeeControls
                  sessionId={confirmedSession.id}
                  members={attendeeMembers}
                  viewerIsDm={viewerIsDm}
                />
              </div>
            </details>

            {viewerIsDm ? (
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <ConfirmSessionForm
                    campaignId={campaign.campaignId}
                    date={date}
                    session={{
                      id: confirmedSession.id,
                      startTime: confirmedSession.startTime,
                      durationMinutes: confirmedSession.durationMinutes,
                      mode: confirmedSession.mode,
                      location: confirmedSession.location,
                    }}
                  />
                </div>
                <CancelSessionMenu
                  sessionId={confirmedSession.id}
                  date={date}
                  attendeeCount={attendeeMembers.filter((member) => member.isAttending).length}
                  members={campaign.players}
                  className="shrink-0"
                />
              </div>
            ) : confirmedSession.viewerCanSelfJoin ? (
              <SelfJoinButton sessionId={confirmedSession.id} viewerId={currentUserId} />
            ) : confirmedSession.viewerSelfJoinBlockedBy ? (
              <p className="flex items-start gap-1.5 text-help text-ink">
                <StatusIcon kind="N" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-n" />
                {t("sessions.selfJoinBlocked", {
                  campaign: confirmedSession.viewerSelfJoinBlockedBy,
                })}
              </p>
            ) : null}
          </div>
        ) : (
          <>
            <div className="divide-y divide-border border-t-[1px] border-border">
              {campaign.players.map((player) => (
                <PlayerStatusRow key={player.userId} player={player} />
              ))}
            </div>
            {viewerIsDm ? (
              isViable(campaign.viability) ? (
                <ConfirmSessionForm
                  campaignId={campaign.campaignId}
                  date={date}
                  lastPlace={campaign.lastPlace}
                  attendeeNames={
                    confirmableNames.length < campaign.players.length
                      ? confirmableNames
                      : undefined
                  }
                />
              ) : (
                <ForceSessionMenu
                  campaignId={campaign.campaignId}
                  date={date}
                  players={campaign.players}
                  currentUserId={currentUserId}
                  viability={campaign.viability}
                  hasRequirements={campaign.requirements !== null || hasOptionalPlayers}
                  lastPlace={campaign.lastPlace}
                />
              )
            ) : null}
          </>
        )}

        <Link
          href={`/campaigns/${campaign.campaignId}`}
          className="inline-flex min-h-[44px] items-center gap-1 self-start text-ui font-semibold text-brand hover:underline"
        >
          {t("calendar.panel.seeCampaign")}
          <Icon name="arrow-right" className="h-4 w-4" />
        </Link>
      </div>
    </details>
  );
}
