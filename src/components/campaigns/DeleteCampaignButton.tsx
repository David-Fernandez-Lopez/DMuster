"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/ui/Button";

interface DeleteCampaignButtonProps {
  campaignId: string;
}

/**
 * Two-step inline delete control for a campaign (no modal). The first tap
 * reveals a confirmation row; confirming issues a `DELETE` to the campaigns
 * API and refreshes the server-rendered list. A failed delete (e.g. the user
 * lost the DM role mid-session → 403) surfaces a translated error.
 *
 * @param {DeleteCampaignButtonProps} props - The campaign to delete.
 * @returns {JSX.Element} The delete control.
 */
export default function DeleteCampaignButton({
  campaignId,
}: DeleteCampaignButtonProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  /**
   * Sends the delete request and, on success, refreshes the list so the card
   * disappears. On failure it keeps the row visible and shows the error.
   */
  async function handleDelete() {
    setIsPending(true);
    setErrorKey(null);

    try {
      const response = await fetch(`/api/campaigns/${campaignId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "campaigns.errors.unknown");
        return;
      }

      router.refresh();
    } catch {
      setErrorKey("campaigns.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        {t("campaigns.actions.delete")}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-ui text-ink">{t("campaigns.actions.confirmDelete")}</p>
      <div className="flex items-center gap-2">
        <Button
          variant="dangerSolid"
          onClick={handleDelete}
          disabled={isPending}
        >
          {isPending ? t("common.loading") : t("campaigns.actions.confirmYes")}
        </Button>
        <Button
          variant="secondary"
          onClick={() => setConfirming(false)}
          disabled={isPending}
        >
          {t("common.cancel")}
        </Button>
      </div>
      {errorKey ? (
        <p className="text-ui text-n" role="alert">
          {t(errorKey)}
        </p>
      ) : null}
    </div>
  );
}
