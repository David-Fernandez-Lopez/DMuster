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
 * player can adjust their answer. Below the user's own campaign cards, a read-only "Otras partidas este día" section
 * lists other campaigns' sessions that day.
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
  const { i18n } = useTranslation();

  const longDate = new Intl.DateTimeFormat(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(toUtcDate(date));

  const title = longDate.charAt(0).toUpperCase() + longDate.slice(1);

  return (
    <Panel title={title} onClose={onClose}>
      <AvailabilityToggle date={date} initialStatus={initialStatus} onPersisted={onPersisted} />

      {detail.length > 0 ? (
        <div className="mt-5 grid grid-cols-1 items-start gap-3">
          {detail.map((campaign) => (
            <CampaignViabilityCard
              key={campaign.campaignId}
              date={date}
              campaign={campaign}
              currentUserId={currentUserId}
            />
          ))}
        </div>
      ) : null}

      <OtherSessionsList sessions={foreignSessions} />
    </Panel>
  );
}
