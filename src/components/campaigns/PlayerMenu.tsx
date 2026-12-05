"use client";

import { useTranslation } from "react-i18next";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Menu from "@/components/ui/Menu";
import { useConfirmAction } from "@/components/ui/useConfirmAction";

interface PlayerMenuProps {
  campaignId: string;
  campaignName: string;
  userId: string;
  /** The member's name, for the dialog's question. */
  name: string;
}

/**
 * The ⋯ menu of a player's row on the players page (RW-11). Its only entry for now is «Quitar jugador»,
 * destructive, so it asks first: removal used to be one tap on the reasoning that the picker re-adds in one
 * tap, which hides that the person's session sign-ups go too. A failed removal (the last DM, the DM role
 * lost mid-session) shows its translated reason in the dialog.
 *
 * @param {PlayerMenuProps} props
 * @returns {JSX.Element}
 */
export default function PlayerMenu({ campaignId, campaignName, userId, name }: PlayerMenuProps) {
  const { t } = useTranslation();
  const action = useConfirmAction("campaigns.errors.unknown");

  return (
    <>
      <Menu
        label={t("menu.player", { name })}
        items={[{ label: t("confirm.removePlayer.action"), destructive: true, onSelect: action.openDialog }]}
        className="shrink-0"
      />
      <ConfirmDialog
        open={action.open}
        title={t("confirm.removePlayer.title", { name, campaign: campaignName })}
        impact={t("confirm.removePlayer.impact")}
        confirmLabel={t("confirm.removePlayer.action")}
        onConfirm={() =>
          void action.run(() =>
            fetch(`/api/campaigns/${campaignId}/players`, {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ userId }),
            }),
          )
        }
        onCancel={action.close}
        pending={action.pending}
        error={action.error}
      />
    </>
  );
}
