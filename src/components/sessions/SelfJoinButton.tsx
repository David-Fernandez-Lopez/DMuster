"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/toast/ToastProvider";

interface SelfJoinButtonProps {
  /** The confirmed session being joined. */
  sessionId: string;
  /** The signed-in user, who is the one joining (and the one an Undo removes). */
  viewerId: string;
  /** `secondary` where it is one of many on the screen («Próximas partidas»). */
  variant?: "primary" | "secondary";
}

/**
 * "Apuntarme" (roadmap #22): lets a member who missed the initial
 * attendee set add themselves once they've answered Sí, without bothering the
 * DM. Posts with an empty body — the server resolves the session user as the
 * self-join target. Only rendered by the caller when
 * `confirmedSession.viewerCanSelfJoin` is true; a race (someone else changed
 * the state between render and click) surfaces as a translated inline error. On success an
 * Undo toast takes the sign-up back (a member may remove themselves, RW-12).
 *
 * @param {SelfJoinButtonProps} props
 * @returns {JSX.Element}
 */
export default function SelfJoinButton({ sessionId, viewerId, variant = "primary" }: SelfJoinButtonProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorParams, setErrorParams] = useState<
    Record<string, string> | undefined
  >();

  async function handleClick() {
    setIsPending(true);
    setErrorKey(null);
    setErrorParams(undefined);

    try {
      const response = await fetch(`/api/sessions/${sessionId}/attendees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "sessions.errors.unknown");
        setErrorParams(body?.params);
        return;
      }

      router.refresh();
      toast.show({
        message: t("toast.joined"),
        undoFailedMessage: t("toast.undoFailed"),
        onUndo: async () => {
          const undone = await fetch(`/api/sessions/${sessionId}/attendees/${viewerId}`, { method: "DELETE" });
          if (!undone.ok) {
            throw new Error(`Could not leave the session (${undone.status})`);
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
        variant={variant}
        onClick={handleClick}
        disabled={isPending}
        className="w-full"
      >
        {isPending ? t("common.loading") : t("sessions.selfJoin")}
      </Button>
      {errorKey ? (
        <p className="text-ui text-n" role="alert">
          {t(errorKey, errorParams)}
        </p>
      ) : null}
    </div>
  );
}
