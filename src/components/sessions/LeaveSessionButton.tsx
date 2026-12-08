"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { useConfirmAction } from "@/components/ui/useConfirmAction";

interface LeaveSessionButtonProps {
  sessionId: string;
  /** The signed-in user, who is the one leaving. */
  viewerId: string;
  /** Whether they could sign up again (they answered Sí or Online). If not, leaving asks first. */
  canRejoin: boolean;
}

/**
 * «Desapuntarme» (RW-23): a player takes themselves off a session. When they could sign up again it happens at once and the
 * toast offers to undo it; when their answer would not let them back in, it is not undoable, so a dialog says so first.
 *
 * @param {LeaveSessionButtonProps} props
 * @returns {JSX.Element}
 */
export default function LeaveSessionButton({ sessionId, viewerId, canRejoin }: LeaveSessionButtonProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const action = useConfirmAction("sessions.errors.unknown");
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const leave = () => fetch(`/api/sessions/${sessionId}/attendees/${viewerId}`, { method: "DELETE" });

  /** Leaves at once, offering Undo. */
  async function leaveNow() {
    setIsPending(true);
    setErrorKey(null);
    try {
      const response = await leave();
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "sessions.errors.unknown");
        return;
      }
      router.refresh();
      toast.show({
        message: t("toast.left"),
        undoFailedMessage: t("toast.undoFailed"),
        onUndo: async () => {
          const undone = await fetch(`/api/sessions/${sessionId}/attendees`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          if (!undone.ok) {
            throw new Error(`Could not rejoin the session (${undone.status})`);
          }
          router.refresh();
        },
      });
    } catch {
      setErrorKey("sessions.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="secondary"
        onClick={() => (canRejoin ? void leaveNow() : action.openDialog())}
        disabled={isPending}
        className="w-full"
      >
        {isPending ? t("common.loading") : t("sessions.leave")}
      </Button>
      {errorKey ? (
        <p className="text-ui text-ink" role="alert">
          {t(errorKey)}
        </p>
      ) : null}
      <ConfirmDialog
        open={action.open}
        title={t("confirm.leaveSession.title")}
        impact={t("confirm.leaveSession.impact")}
        confirmLabel={t("confirm.leaveSession.action")}
        onConfirm={() => void action.run(leave)}
        onCancel={action.close}
        pending={action.pending}
        error={action.error}
      />
    </div>
  );
}
