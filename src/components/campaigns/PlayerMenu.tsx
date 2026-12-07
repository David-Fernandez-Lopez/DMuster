"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import CharacterFormModal, { type CharacterFormMode } from "@/components/characters/CharacterFormModal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Menu, { type MenuItem } from "@/components/ui/Menu";
import { useConfirmAction } from "@/components/ui/useConfirmAction";
import type { UnassignedEntryCount } from "@/lib/characterService";

interface PlayerMenuProps {
  campaignId: string;
  campaignName: string;
  userId: string;
  /** The member's name, for the dialogs' questions. */
  name: string;
  isDm: boolean;
  /** Their active character (never a DM's). */
  character: { id: string; name: string; concept: string | null; startedMonth?: string } | null;
  /** Their entries without a character, offered to a new one. */
  unassigned: UnassignedEntryCount;
}

/**
 * The ⋯ menu of a member's row on the players tab (RW-11, RW-17): their character (add, or edit and change), the change of
 * role and, last and in red, «Quitar jugador». The role change and the removal ask first; a refusal (the last DM, the DM role
 * lost mid-session) shows its translated reason in the dialog.
 *
 * @param {PlayerMenuProps} props
 * @returns {JSX.Element}
 */
export default function PlayerMenu({
  campaignId,
  campaignName,
  userId,
  name,
  isDm,
  character,
  unassigned,
}: PlayerMenuProps) {
  const { t } = useTranslation();
  const removal = useConfirmAction("campaigns.errors.unknown");
  const roleChange = useConfirmAction("campaigns.errors.unknown");
  const [mode, setMode] = useState<CharacterFormMode | null>(null);
  const roleKey = isDm ? "confirm.makePlayer" : "confirm.makeDm";

  const characterItems: MenuItem[] = isDm
    ? []
    : character
      ? [
          { label: t("characters.edit"), icon: "pencil", onSelect: () => setMode("edit") },
          { label: t("characters.change"), onSelect: () => setMode("change") },
        ]
      : [{ label: t("characters.add"), onSelect: () => setMode("create") }];

  /** Sends a request about this member. */
  const send = (method: "PUT" | "DELETE", body: object) =>
    fetch(`/api/campaigns/${campaignId}/players`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  return (
    <>
      <Menu
        label={t("menu.player", { name })}
        items={[
          ...characterItems,
          { label: t(`${roleKey}.action`), onSelect: roleChange.openDialog },
          { label: t("confirm.removePlayer.action"), destructive: true, onSelect: removal.openDialog },
        ]}
        className="shrink-0"
      />
      {mode ? (
        <CharacterFormModal
          mode={mode}
          campaignId={campaignId}
          campaignName={campaignName}
          player={{ userId, name }}
          isOwn={false}
          character={character}
          unassigned={unassigned}
          onClose={() => setMode(null)}
        />
      ) : null}
      <ConfirmDialog
        tone="primary"
        open={roleChange.open}
        title={t(`${roleKey}.title`, { name })}
        impact={
          !isDm && character
            ? t("confirm.makeDm.impactCharacter", { character: character.name })
            : t(`${roleKey}.impact`)
        }
        confirmLabel={t(`${roleKey}.action`)}
        onConfirm={() => void roleChange.run(() => send("PUT", { userId, role: isDm ? "PLAYER" : "DM" }))}
        onCancel={roleChange.close}
        pending={roleChange.pending}
        error={roleChange.error}
      />
      <ConfirmDialog
        open={removal.open}
        title={t("confirm.removePlayer.title", { name, campaign: campaignName })}
        impact={t("confirm.removePlayer.impact")}
        confirmLabel={t("confirm.removePlayer.action")}
        onConfirm={() => void removal.run(() => send("DELETE", { userId }))}
        onCancel={removal.close}
        pending={removal.pending}
        error={removal.error}
      />
    </>
  );
}
