"use client";

import { useRouter } from "next/navigation";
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
  /** Layout utilities for the ⋯ trigger. */
  className?: string;
}

/**
 * The ⋯ menu of a campaign card (RW-11, RW-24): shortcuts to its rolls, its players and (for a DM) its settings, and then
 * «Eliminar campaña» for a DM or «Salir de la campaña» for a player. Those two are destructive and go through a `ConfirmDialog` that says what is lost.
 * Leaving cannot be undone by the person who did it (only a DM can add them back), and a campaign's only
 * DM is refused by the API: the translated reason shows inside the dialog, which stays open.
 *
 * @param {CampaignMenuProps} props
 * @returns {JSX.Element}
 */
export default function CampaignMenu({ campaignId, campaignName, isDm, viewerId, className }: CampaignMenuProps) {
  const router = useRouter();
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
        items={[
          { label: t("campaigns.actions.rolls"), onSelect: () => router.push(`/campaigns/${campaignId}/rolls`) },
          { label: t("campaigns.actions.players"), onSelect: () => router.push(`/campaigns/${campaignId}/players`) },
          ...(isDm
            ? [{ label: t("campaigns.tabs.settings"), onSelect: () => router.push(`/campaigns/${campaignId}/settings`) }]
            : []),
          { label: t(`${key}.action`), destructive: true, onSelect: action.openDialog },
        ]}
        className={className}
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
