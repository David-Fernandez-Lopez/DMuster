"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import AvailabilityToggle from "@/components/availability/AvailabilityToggle";
import AttendeeControls, { type AttendeeListMember } from "@/components/sessions/AttendeeControls";
import CancelSessionMenu from "@/components/sessions/CancelSessionMenu";
import LeaveSessionButton from "@/components/sessions/LeaveSessionButton";
import SelfJoinButton from "@/components/sessions/SelfJoinButton";
import StatusIcon from "@/components/status/StatusIcon";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import CampaignBadge from "@/components/ui/CampaignBadge";
import Icon from "@/components/ui/Icon";
import Panel from "@/components/ui/Panel";
import { relativeDay, sessionRange } from "@/lib/campaignSummary";
import SessionPlaceLine from "./SessionPlaceLine";
import type { UpcomingSessionDto } from "@/lib/confirmedSessionService";
import { toUtcDate } from "@/lib/date";
import { attendeeMark, isInProgress } from "@/lib/sessionCard";
import { isAvailableResponse } from "@/lib/viability";

interface SessionCardProps {
  session: UpcomingSessionDto;
  /** The signed-in user. */
  viewerId: string;
  /** The server's day and time, for «En curso» and «En 7 días». */
  now: { date: string; time: string };
}

/**
 * One confirmed session of «Próximas partidas» (RW-23): the short date with how far it is (or «En curso»), the campaign
 * (badge and name lead to it) with its system and master, start and end, and who plays as chips that mark only the
 * exceptions. At the bottom, what the viewer can do: a player signs up or off (or answers the day first, if that is what
 * stops them); a master sees who is missing and manages attendees in a panel, and cancels from the ⋯ menu.
 *
 * @param {SessionCardProps} props
 * @returns {JSX.Element}
 */
export default function SessionCard({ session, viewerId, now }: SessionCardProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [managing, setManaging] = useState(false);

  const date = new Intl.DateTimeFormat(i18n.language, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
    .format(toUtcDate(session.date))
    .replace(/[.,]/g, "");
  const running = isInProgress(session, now);

  const attendeeIdSet = new Set(session.attendees.map((attendee) => attendee.userId));
  const members: AttendeeListMember[] = session.campaignMembers.map((member) => ({
    ...member,
    isAttending: attendeeIdSet.has(member.userId),
  }));
  // The master leads the chips.
  const playing = members.filter((member) => member.isAttending).sort((a, b) => Number(b.isDm) - Number(a.isDm));
  const viewer = members.find((member) => member.userId === viewerId);
  const masters = members.filter((member) => member.isDm).map((member) => member.name);
  const subtitle = [
    session.systemName,
    session.viewerIsDm ? t("sessions.youAreDm") : t("sessions.masters", { names: masters.join(", ") }),
  ]
    .filter(Boolean)
    .join(" · ");
  const campaignHref = `/campaigns/${session.campaignId}`;

  return (
    <li
      data-session={session.id}
      data-fairy-perch={`session-${session.id}`}
      className={`flex flex-col gap-3 rounded-[var(--radius-card)] border bg-bg-elevated p-4 ${running ? "border-brand" : "border-border"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-card font-bold text-ink first-letter:uppercase">{date}</p>
        <span
          className={`rounded-full px-3 py-1 text-help font-bold ${running ? "bg-brand text-on-brand" : "bg-brand-soft text-ink"}`}
        >
          {running ? t("sessions.inProgress") : relativeDay(now.date, session.date, t)}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Link href={campaignHref} tabIndex={-1} aria-hidden="true">
          <CampaignBadge tag={session.campaignTag} colorSlot={session.campaignColorSlot} shape="circle" />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-display text-name font-semibold text-ink">
            <Link href={campaignHref} className="hover:underline">
              {session.campaignName}
            </Link>
          </h2>
          <p className="text-help text-ink-muted">{subtitle}</p>
        </div>
        <Link
          href={campaignHref}
          aria-label={t("sessions.seeCampaign", { name: session.campaignName })}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 text-ui font-semibold text-brand hover:underline"
        >
          {t("sessions.see")}
          <Icon name="arrow-right" className="h-4 w-4" />
        </Link>
      </div>

      <p className="text-ui font-bold text-ink">{sessionRange(session, t)}</p>
      <SessionPlaceLine session={session} />

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ui text-ink-muted">{t("sessions.playing", { count: playing.length })}</span>
        <ul className="contents">
          {playing.map((member) => {
            const mark = attendeeMark(member.status);
            return (
              <li
                key={member.userId}
                className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-border bg-bg py-1 pr-3 pl-1 text-help text-ink"
              >
                <Avatar name={member.name} initials={member.initials} size="xs" />
                <span className="font-semibold">{member.name}</span>
                {member.isDm ? (
                  <span className="font-bold text-brand">· {t("sessions.dmMark")}</span>
                ) : member.character ? (
                  <span className="text-ink-muted">· {member.character}</span>
                ) : null}
                {mark ? (
                  <span className="inline-flex items-center gap-1 font-bold">
                    <StatusIcon
                      kind={mark}
                      className={`h-3 w-3 ${{ O: "text-o", T: "text-t", N: "text-n", NONE: "text-ink-muted" }[mark]}`}
                    />
                    {t(`sessions.mark.${mark}`)}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-auto">
        {session.viewerIsDm ? (
          <div className="flex items-start gap-2">
            <Button variant="secondary" onClick={() => setManaging(true)} className="flex-1">
              {t("sessions.whoIsMissing")}
            </Button>
            <CancelSessionMenu
              sessionId={session.id}
              date={session.date}
              attendeeCount={session.attendees.length}
              members={session.campaignMembers}
              extraItems={[{ label: t("calendar.panel.manageAttendees"), onSelect: () => setManaging(true) }]}
              className="shrink-0"
            />
          </div>
        ) : viewer?.isAttending ? (
          <LeaveSessionButton
            sessionId={session.id}
            viewerId={viewerId}
            canRejoin={isAvailableResponse(viewer.status)}
          />
        ) : session.viewerCanSelfJoin ? (
          // A perch of the fairy: where Nat shows a newcomer how to join (FA-02, `basics-join`).
          <div data-fairy-perch="join" data-fairy-perch-side="top-right">
            <SelfJoinButton sessionId={session.id} viewerId={viewerId} variant="secondary" />
          </div>
        ) : session.viewerSelfJoinBlockedBy ? (
          <p className="flex items-start gap-1.5 text-help text-ink">
            <StatusIcon kind="B" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-b" />
            {t("sessions.selfJoinBlocked", { campaign: session.viewerSelfJoinBlockedBy })}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-help text-ink-muted">{t("sessions.answerToJoin")}</p>
            <AvailabilityToggle
              date={session.date}
              initialStatus={viewer?.status ?? null}
              onPersisted={() => router.refresh()}
            />
          </div>
        )}
      </div>

      {managing ? (
        <Panel title={session.campaignName} subtitle={date} onClose={() => setManaging(false)}>
          <AttendeeControls sessionId={session.id} members={members} viewerIsDm />
        </Panel>
      ) : null}
    </li>
  );
}
