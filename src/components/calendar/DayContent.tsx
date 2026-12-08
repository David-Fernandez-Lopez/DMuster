import { useTranslation } from "react-i18next";

import SessionChip from "@/components/calendar/SessionChip";
import CampaignBadge from "@/components/ui/CampaignBadge";
import type { ForeignSessionDto } from "@/lib/calendarService";
import type { DayChips } from "@/lib/calendarView";

/** The state pills' columns, so they line up one under another in the month and the list. */
export const PILL_GRID = "grid w-full grid-cols-[repeat(auto-fill,minmax(min(4.25rem,100%),1fr))] content-start gap-1";

/**
 * What a day holds, in the month's cell and the list's row (RW-20): the user's confirmed sessions, then other campaigns' (muted),
 * then every campaign that passes the filters, in its state's colour and icon. The campaign's own colour is only the dot.
 *
 * @param {object} props - Component props.
 * @param {DayChips} props.day - The user's own seals and pills.
 * @param {ForeignSessionDto[]} props.foreign - Other campaigns' sessions to show.
 * @param {boolean} [props.alwaysTime] - Whether sessions keep their time on a phone.
 * @returns {JSX.Element}
 */
export default function DayContent({
  day,
  foreign,
  alwaysTime = false,
}: {
  day: DayChips;
  foreign: ForeignSessionDto[];
  alwaysTime?: boolean;
}) {
  const { t } = useTranslation();
  /** «Partida de Vampiro, 16:30». */
  const words = (name: string, time: string | null) =>
    t("calendar.sessionOf", { name, time: time ?? t("sessions.allDay") });

  return (
    <>
      {day.sessions.map((session) => (
        <SessionChip
          key={session.campaignId}
          alwaysTime={alwaysTime}
          tag={session.tag}
          time={session.startTime}
          label={words(session.name, session.startTime)}
        />
      ))}
      {foreign.map((session) => (
        <SessionChip
          key={session.id}
          foreign
          alwaysTime={alwaysTime}
          tag={session.campaignTag}
          time={session.startTime}
          label={words(session.campaignName, session.startTime)}
        />
      ))}
      {day.chips.map((chip) => (
        <span key={chip.campaignId} className="inline-flex">
          <CampaignBadge size="sm" tag={chip.tag} colorSlot={chip.colorSlot} status={chip.viability} tinted className="w-full justify-center" />
          <span className="sr-only">
            {chip.name}: {t(`calendar.viability.${chip.viability}`)}
          </span>
        </span>
      ))}
    </>
  );
}
