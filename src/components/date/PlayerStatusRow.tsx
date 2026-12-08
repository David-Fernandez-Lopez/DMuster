"use client";

import { useTranslation } from "react-i18next";

import StatusPill from "@/components/date/StatusPill";
import type { PlayerDayStatus } from "@/lib/calendarService";

/**
 * One member's row inside a campaign card of the day's panel (RW-21): the player first, their character beside them (or
 * «sin personaje»; a DM reads «Máster»), a tag for someone the session can do without («Opcional», «Siempre opcional») and
 * their answer for the day, or «Juega en AC».
 *
 * @param {object} props - Component props.
 * @param {PlayerDayStatus} props.player - The member's day.
 * @returns {JSX.Element}
 */
export default function PlayerStatusRow({ player }: { player: PlayerDayStatus }) {
  const { t } = useTranslation();
  const role = player.isDm ? t("date.dmBadge") : (player.character ?? t("calendar.panel.noCharacter"));
  const tag = !player.isOptional ? null : t(player.alwaysOptional ? "calendar.panel.alwaysOptional" : "date.optionalBadge");

  return (
    <div className="flex min-h-[44px] items-center gap-2 py-1.5">
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5">
        <span className="text-ui font-bold text-ink">{player.name}</span>
        <span className="text-help text-ink-muted">· {role}</span>
        {tag ? <span className="text-label font-bold uppercase text-ink-muted">{tag}</span> : null}
      </span>
      <StatusPill status={player.status} busyIn={player.busyIn} />
    </div>
  );
}
