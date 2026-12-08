"use client";

import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

import { useToast } from "@/components/ui/toast/ToastProvider";

/**
 * Deleting a roll does not ask (RW-12): the entry hides at once and an Undo toast offers to bring it back; the `DELETE` is
 * only sent when that toast ends. If the request then fails the entry comes back with an error notice.
 *
 * @returns {(eventId: string) => void} Hides the entry and queues its deletion.
 */
export function useDeleteRoll(): (eventId: string) => void {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();

  return (eventId) => {
    toast.hide(eventId);
    toast.show({
      message: t("toast.rollDeleted"),
      undoFailedMessage: t("toast.undoFailed"),
      onUndo: () => toast.unhide(eventId),
      onExpire: async () => {
        try {
          // `keepalive` lets the request outlive a page that is being left.
          const response = await fetch(`/api/dice-events/${eventId}`, { method: "DELETE", keepalive: true });
          if (!response.ok) {
            throw new Error(`Could not delete the roll (${response.status})`);
          }
          router.refresh();
        } catch (error) {
          console.error("[DICE_EVENTS/DELETE] Deferred delete failed:", error);
          toast.unhide(eventId);
          toast.show({ message: t("toast.deleteFailed"), tone: "error" });
        }
      },
    });
  };
}
