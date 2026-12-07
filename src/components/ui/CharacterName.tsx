"use client";

import { useTranslation } from "react-i18next";

import Icon from "./Icon";

interface CharacterNameProps {
  /**
   * Where it is shown. `table` (the rolls log, the chronicle): the character first, the player under, «PNJ» over a DM's name.
   * `organisation` (players, sessions): the player first and the character under.
   */
  context: "table" | "organisation";
  playerName: string;
  /** The character, or nothing when the player has none. */
  character?: { name: string; concept?: string | null; status?: "ACTIVE" | "RETIRED" | "FALLEN" } | null;
  /** DMs have no character: their entries show as «PNJ». */
  isDm?: boolean;
  /** Extra classes for the first line. */
  className?: string;
  /** Extra classes for the second line. */
  playerClassName?: string;
}

/**
 * Who it is, as a player/character pair (RW-13), in the order the screen needs: the table screens put the character first,
 * the organisation screens the player. A retired or fallen character carries its own icon (the pergamino, the skull) and a
 * screen-reader word, so the state never rests on colour.
 *
 * @param {CharacterNameProps} props
 * @returns {JSX.Element}
 */
export default function CharacterName({
  context,
  playerName,
  character,
  isDm = false,
  className = "",
  playerClassName = "",
}: CharacterNameProps) {
  const { t } = useTranslation();
  const status = character?.status && character.status !== "ACTIVE" ? character.status : null;

  const characterLabel = character ? (
    <>
      {status ? (
        <>
          <Icon name={status === "RETIRED" ? "retired" : "fallen"} className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
          <span className="sr-only">{t(`characters.status.${status}`)}: </span>
        </>
      ) : null}
      {character.name}
    </>
  ) : null;

  if (context === "table") {
    const first = characterLabel ?? (isDm ? t("characters.npc") : null);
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

  const second = character ? (
    <>
      {characterLabel}
      {character.concept ? ` · ${character.concept}` : ""}
    </>
  ) : isDm ? null : (
    t("characters.noneOther")
  );
  return (
    <span className="flex min-w-0 flex-col">
      <span className={`truncate ${className}`}>{playerName}</span>
      {second ? <span className={`truncate text-ui font-normal text-ink-muted ${playerClassName}`}>{second}</span> : null}
    </span>
  );
}
