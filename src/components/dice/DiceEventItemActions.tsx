"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import DiceEventFormModal, {
  type DiceEventFormValues,
} from "@/components/dice/DiceEventFormModal";
import type { DiceEventCampaignContext } from "@/lib/diceEventService";
import Button from "@/components/ui/Button";
import { useHiddenIds, useToast } from "@/components/ui/toast/ToastProvider";

interface DiceEventItemActionsProps {
  /** The entry's current values, to prefill the edit form. */
  event: DiceEventFormValues;
  /** The campaign of the entry (the form only needs that one). */
  campaign: DiceEventCampaignContext;
  /** Id of the signed-in user. */
  viewerId: string;
  /** "YYYY-MM-DD" of today. */
  today: string;
  /**
   * When given, "Edit" calls it instead of opening the form here, so a parent
   * that already shows a modal can swap it for the form.
   */
  onEdit?: () => void;
  /** Called when "Delete" is pressed, so a parent that shows this in a panel can close it. */
  onDeleted?: () => void;
}

/**
 * Edit and delete controls of one log entry. Any member of the campaign may use
 * both (the API enforces membership). Delete does not ask (RW-12): the entry hides
 * at once and an Undo toast offers to bring it back; the `DELETE` is only sent when
 * that toast ends, so Undo has nothing to restore. If the request then fails the
 * entry comes back with an error notice.
 *
 * While hidden it renders only a `data-deleted` marker, which the list item around it
 * uses (`has-[[data-deleted]]:hidden`) to disappear.
 *
 * @param {DiceEventItemActionsProps} props
 * @returns {JSX.Element}
 */
export default function DiceEventItemActions({
  event,
  campaign,
  viewerId,
  today,
  onEdit,
  onDeleted,
}: DiceEventItemActionsProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const hidden = useHiddenIds().has(event.id);
  const [editing, setEditing] = useState(false);

  /** Hides the entry and queues its deletion behind the Undo toast. */
  function handleDelete() {
    toast.hide(event.id);
    onDeleted?.();
    toast.show({
      message: t("toast.rollDeleted"),
      undoFailedMessage: t("toast.undoFailed"),
      onUndo: () => toast.unhide(event.id),
      onExpire: async () => {
        try {
          // `keepalive` lets the request outlive a page that is being left.
          const response = await fetch(`/api/dice-events/${event.id}`, { method: "DELETE", keepalive: true });
          if (!response.ok) {
            throw new Error(`Could not delete the roll (${response.status})`);
          }
          router.refresh();
        } catch (error) {
          console.error("[DICE_EVENTS/DELETE] Deferred delete failed:", error);
          toast.unhide(event.id);
          toast.show({ message: t("toast.deleteFailed"), tone: "error" });
        }
      },
    });
  }

  if (hidden) {
    return <span hidden data-deleted="" />;
  }
  if (campaign.archived) {
    return null; // read-only (RW-15)
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={() => (onEdit ? onEdit() : setEditing(true))}>
          {t("diceEvents.edit")}
        </Button>
        <Button variant="danger" onClick={handleDelete}>
          {t("diceEvents.delete")}
        </Button>
      </div>
      {editing ? (
        <DiceEventFormModal
          campaigns={[campaign]}
          viewerId={viewerId}
          today={today}
          event={event}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </div>
  );
}
