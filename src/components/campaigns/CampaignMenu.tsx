"use client";

import { useTranslation } from "react-i18next";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Menu from "@/components/ui/Menu";
import { useConfirmAction } from "@/components/ui/useConfirmAction";

interface CampaignMenuProps {
  campaignId: string;
  campaignName: string;
  /** A DM deletes the campaign; a player leaves it. */
  isDm: boolean;
  /** The signed-in user, who is both the actor and the target of leaving. */
  viewerId: string;
}

/**
 * The ⋯ menu of a campaign card (RW-11). For a DM its only entry is «Eliminar campaña»; for a player,
 * «Salir de la campaña». Both are destructive and go through a `ConfirmDialog` that says what is lost.
 * Leaving cannot be undone by the person who did it (only a DM can add them back), and a campaign's only
 * DM is refused by the API: the translated reason shows inside the dialog, which stays open.
 *
 * @param {CampaignMenuProps} props
 * @returns {JSX.Element}
 */
export default function CampaignMenu({ campaignId, campaignName, isDm, viewerId }: CampaignMenuProps) {
  const { t } = useTranslation();
  const action = useConfirmAction("campaigns.errors.unknown");
  const key = isDm ? "confirm.deleteCampaign" : "confirm.leaveCampaign";

  /** Sends the delete (DM) or the removal of the viewer (player). */
  function handleConfirm() {
    void action.run(() =>
      isDm
        ? fetch(`/api/campaigns/${campaignId}`, { method: "DELETE" })
        : fetch(`/api/campaigns/${campaignId}/players`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: viewerId }),
          }),
    );
  }

  return (
    <>
      <Menu
        label={t("menu.campaign", { name: campaignName })}
        items={[{ label: t(`${key}.action`), destructive: true, onSelect: action.openDialog }]}
        className="ml-auto shrink-0"
      />
      <ConfirmDialog
        open={action.open}
        title={t(`${key}.title`, { campaign: campaignName })}
        impact={t(`${key}.impact`)}
        confirmLabel={t(`${key}.action`)}
        onConfirm={handleConfirm}
        onCancel={action.close}
        pending={action.pending}
        error={action.error}
      />
    </>
  );
}
