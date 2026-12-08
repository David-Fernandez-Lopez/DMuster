"use client";

import { useTranslation } from "react-i18next";

import AvailabilityToggle, {
  type ResponseStatus,
} from "@/components/availability/AvailabilityToggle";
import OtherSessionsList from "@/components/calendar/OtherSessionsList";
import CampaignViabilityCard from "@/components/date/CampaignViabilityCard";
import type {
  CampaignDayViability,
  ForeignSessionDto,
} from "@/lib/calendarService";
import { toUtcDate } from "@/lib/date";
import { groupDayCampaigns } from "@/lib/dayPanel";
import { isViable } from "@/lib/viability";
import Icon from "@/components/ui/Icon";
import Panel from "@/components/ui/Panel";

interface DayAvailabilityModalProps {
  /** The selected day, "YYYY-MM-DD". */
  date: string;
  /** The user's current stored response for the day, or `null` when pending. */
  initialStatus: ResponseStatus;
  /** The user's campaigns' viability for the day (the per-campaign breakdown). */
  detail: CampaignDayViability[];
  /** The day's sessions of campaigns the user is not in ("Otras partidas"). */
  foreignSessions: ForeignSessionDto[];
  /** The logged-in user's id, so each campaign card can tell if they're a DM. */
  currentUserId: string;
  /** Forwarded to the toggle; keeps the calendar's live map in sync. */
  onPersisted: (date: string, status: ResponseStatus) => void;
  /** Called on any close path (Escape, backdrop click, or close button). */
  onClose: () => void;
}

/**
 * Panel for responding to a single calendar day, opened when a day is tapped on the grid: a bottom sheet on a phone,
 * centred on desktop (`Panel`, which keeps the navigation bar usable above it). Responding does not auto-close, so the
 * player can adjust their answer. In order (RW-21): the answer, the confirmed sessions (unfolded), the campaigns that need
 * the viewer (`groupDayCampaigns`), the rest folded into «Otras campañas», and a read-only "Otras partidas este día" section
 * with other people's sessions.
 *
 * @param {DayAvailabilityModalProps} props - The day, current status, the
 *   per-campaign breakdown, other campaigns' sessions, and the persisted/close
 *   callbacks.
 * @returns {JSX.Element} The day availability panel.
 */
export default function DayAvailabilityModal({
  date,
  initialStatus,
  detail,
  foreignSessions,
  currentUserId,
  onPersisted,
  onClose,
}: DayAvailabilityModalProps) {
  const { t, i18n } = useTranslation();

  const longDate = new Intl.DateTimeFormat(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(toUtcDate(date));

  const title = longDate.charAt(0).toUpperCase() + longDate.slice(1);

  const { confirmed, main, others } = groupDayCampaigns(detail, currentUserId);
  const viable = [...main, ...others].filter((campaign) => isViable(campaign.viability)).length;
  const subtitle =
    detail.length > 0
      ? `${t("calendar.panel.viable", { count: viable })} · ${t("calendar.panel.confirmed", { count: confirmed.length })}`
      : undefined;
  const busy = detail.some((c) => c.viability === "B" || c.players.some((player) => player.busyIn));

  const card = (campaign: CampaignDayViability, defaultOpen: boolean) => (
    <CampaignViabilityCard
      key={campaign.campaignId}
      date={date}
      campaign={campaign}
      currentUserId={currentUserId}
      defaultOpen={defaultOpen}
    />
  );

  return (
    <Panel title={title} subtitle={subtitle} onClose={onClose}>
      <p className="mb-2 text-label font-bold uppercase text-ink-muted">{t("calendar.panel.yourAnswer")}</p>
      <AvailabilityToggle date={date} initialStatus={initialStatus} onPersisted={onPersisted} />

      {detail.length > 0 ? (
        <div data-day-campaigns className="mt-5 flex flex-col gap-3">
          {confirmed.map((campaign) => card(campaign, true))}
          {main.map((campaign, index) => card(campaign, confirmed.length === 0 && index === 0))}
          {others.length > 0 ? (
            <details data-other-campaigns className="group/others rounded-[var(--radius-card)] border border-dashed border-border">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-2 px-3 text-ui font-semibold text-ink-muted [&::-webkit-details-marker]:hidden">
                {t("calendar.panel.others", { count: others.length })}
                <Icon name="chevron-down" className="h-4 w-4 shrink-0 transition-transform group-open/others:rotate-180" />
              </summary>
              <div className="flex flex-col gap-3 p-2">{others.map((campaign) => card(campaign, false))}</div>
            </details>
          ) : null}
        </div>
      ) : null}

      <OtherSessionsList sessions={foreignSessions} />
      {busy ? <p className="mt-4 text-help text-ink-muted">{t("calendar.panel.busyNote")}</p> : null}
    </Panel>
  );
}
