"use client";

import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useConfirmAction } from "@/components/ui/useConfirmAction";

interface ArchiveCampaignButtonProps {
  campaignId: string;
  campaignName: string;
  /** Whether the campaign is archived now: the control then unarchives. */
  archived: boolean;
}

/**
 * Archive / unarchive control for a campaign. Archiving asks first, through a `ConfirmDialog` (RW-11);
 * unarchiving is harmless and happens in one tap. A refused request (upcoming sessions still active, DM
 * role lost) surfaces its translated error: inside the dialog when archiving, beside the button otherwise.
 *
 * @param {ArchiveCampaignButtonProps} props - The campaign and its current state.
 * @returns {JSX.Element} The control.
 */
export default function ArchiveCampaignButton({
  campaignId,
  campaignName,
  archived,
}: ArchiveCampaignButtonProps) {
  const { t } = useTranslation();
  const action = useConfirmAction("campaigns.errors.unknown");

  /** Sends the archive (POST) or unarchive (DELETE) request. */
  function handleChange() {
    void action.run(() =>
      fetch(`/api/campaigns/${campaignId}/archive`, { method: archived ? "DELETE" : "POST" }),
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        onClick={archived ? handleChange : action.openDialog}
        disabled={action.pending}
      >
        {archived && action.pending
          ? t("common.loading")
          : t(archived ? "campaigns.actions.unarchive" : "campaigns.actions.archive")}
      </Button>
      {archived && action.error ? (
        <p className="text-ui text-n" role="alert">
          {action.error}
        </p>
      ) : null}
      <ConfirmDialog
        open={action.open}
        title={t("confirm.archiveCampaign.title", { campaign: campaignName })}
        impact={t("confirm.archiveCampaign.impact")}
        confirmLabel={t("confirm.archiveCampaign.action")}
        onConfirm={handleChange}
        onCancel={action.close}
        pending={action.pending}
        error={action.error}
      />
    </div>
  );
}
