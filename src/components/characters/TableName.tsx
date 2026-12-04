"use client";

import { useTranslation } from "react-i18next";

interface TableNameProps {
  /** The character, or `null` when there is none. */
  characterName: string | null;
  playerName: string;
  /** DMs have no character: their entries show as "PNJ". */
  isDm: boolean;
  /** Extra classes for the first line. */
  className?: string;
  /** Extra classes for the second line (the player). */
  playerClassName?: string;
}

/**
 * Who rolled, as the table screens (rolls, chronicle) show it: the character
 * first and the player underneath; "PNJ" over a DM's name; just the player when
 * they have no character yet. Organisation screens (players, sessions) use the
 * opposite order and do not use this.
 *
 * @param {TableNameProps} props
 * @returns {JSX.Element}
 */
export default function TableName({ characterName, playerName, isDm, className = "", playerClassName = "" }: TableNameProps) {
  const { t } = useTranslation();
  const first = characterName ?? (isDm ? t("characters.npc") : null);

  if (!first) {
    return <span className={className}>{playerName}</span>;
  }
  return (
    <span className="inline-flex min-w-0 flex-col">
      <span className={className}>{first}</span>
      <span className={`text-help font-normal text-ink-muted ${playerClassName}`}>{playerName}</span>
    </span>
  );
}
