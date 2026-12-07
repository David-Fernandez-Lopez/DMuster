"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import CharacterFormModal from "./CharacterFormModal";
import Menu from "@/components/ui/Menu";
import type { UnassignedEntryCount } from "@/lib/characterService";

interface CharacterMenuProps {
  campaignId: string;
  campaignName: string;
  player: { userId: string; name: string };
  character: { id: string; name: string; concept: string | null; startedMonth?: string };
  unassigned: UnassignedEntryCount;
}

/**
 * The ⋯ of the «Tu personaje» card: edit the active character or change to another one, each opening the character modal.
 *
 * @param {CharacterMenuProps} props
 * @returns {JSX.Element}
 */
export default function CharacterMenu(props: CharacterMenuProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<"edit" | "change" | null>(null);

  return (
    <>
      <Menu
        label={t("menu.character", { name: props.character.name })}
        items={[
          { label: t("characters.edit"), icon: "pencil", onSelect: () => setMode("edit") },
          { label: t("characters.change"), onSelect: () => setMode("change") },
        ]}
        className="shrink-0"
      />
      {mode ? <CharacterFormModal {...props} mode={mode} isOwn onClose={() => setMode(null)} /> : null}
    </>
  );
}
