"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/ui/Button";

interface RevokeInvitationButtonProps {
  invitationId: string;
}

/**
 * Two-step inline control to revoke a pending invitation. Mirrors
 * `CancelSessionButton`: the first tap reveals an inline confirmation row
 * instead of a native `confirm()` dialog. A failed revoke (e.g. it was just
 * accepted) surfaces a translated error and keeps the row visible.
 *
 * @param {RevokeInvitationButtonProps} props - The invitation to revoke.
 * @returns {JSX.Element} The revoke control.
 */
export default function RevokeInvitationButton({
  invitationId,
}: RevokeInvitationButtonProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  /**
   * Sends the revoke request and, on success, refreshes so the invitation's
   * status flips in the list.
   */
  async function handleRevoke() {
    setIsPending(true);
    setErrorKey(null);

    try {
      const response = await fetch(`/api/invitations/${invitationId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "invitations.errors.unknown");
        return;
      }

      router.refresh();
    } catch {
      setErrorKey("invitations.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        {t("invitations.revoke")}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <p className="text-help text-ink">{t("invitations.revokePrompt")}</p>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="dangerSolid"
          onClick={handleRevoke}
          disabled={isPending}
          className="flex-1"
        >
          {isPending ? t("common.loading") : t("invitations.revoke")}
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
        <p className="text-help text-n" role="alert">
          {t(errorKey)}
        </p>
      ) : null}
    </div>
  );
}
