"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/ui/Button";

interface CancelSessionButtonProps {
  sessionId: string;
  /** Campaign members offered as the optional "whose plans changed" cause. */
  members: { userId: string; name: string }[];
}

/**
 * Two-step inline control to cancel a confirmed session (soft delete — the row
 * survives with `cancelledAt` set). Mirrors `DeleteCampaignButton`: the first
 * tap reveals an inline confirmation row instead of a native `confirm()`
 * dialog, consistent with the rest of the app. Shared by the day modal's
 * campaign card and the "Próximas partidas" session card. A failed cancel
 * (e.g. the DM role was lost mid-session → 403, or it was already cancelled →
 * 404) surfaces a translated error and keeps the row visible.
 *
 * Confirming also offers an optional "whose plans changed?" select, sent as
 * `causeUserId` and kept for the statistics view.
 *
 * @param {CancelSessionButtonProps} props - The session to cancel and its members.
 * @returns {JSX.Element} The cancel control.
 */
export default function CancelSessionButton({
  sessionId,
  members,
}: CancelSessionButtonProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [causeUserId, setCauseUserId] = useState("");

  /**
   * Sends the cancel request and, on success, refreshes so the session's
   * confirmed state disappears from the calendar, the day modal and the
   * "Próximas partidas" list.
   */
  async function handleCancel() {
    setIsPending(true);
    setErrorKey(null);

    try {
      const response = await fetch(`/api/sessions/${sessionId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ causeUserId: causeUserId || null }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "sessions.errors.unknown");
        return;
      }

      router.refresh();
    } catch {
      setErrorKey("sessions.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  if (!confirming) {
    return (
      <Button
        variant="danger"
        onClick={() => setConfirming(true)}
        className="w-full"
      >
        {t("sessions.cancel")}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-ui text-ink">{t("sessions.cancelConfirmPrompt")}</p>
      <label className="flex flex-col gap-1 text-help text-ink-muted">
        {t("sessions.cancelCause")}
        <select
          value={causeUserId}
          onChange={(event) => setCauseUserId(event.target.value)}
          disabled={isPending}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg-elevated px-3 text-ui text-ink"
        >
          <option value="">{t("sessions.cancelCauseNone")}</option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center gap-2">
        <Button
          variant="dangerSolid"
          onClick={handleCancel}
          disabled={isPending}
          className="flex-1"
        >
          {isPending ? t("common.loading") : t("sessions.cancelYes")}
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
