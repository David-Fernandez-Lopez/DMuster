"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { AssignableUser } from "@/lib/campaignPlayerService";
import Button from "@/components/ui/Button";

interface AddPlayerPickerProps {
  campaignId: string;
  /** Registered users not yet in the campaign, ordered by name. */
  candidates: AssignableUser[];
}

/**
 * The users a DM can add to the campaign (inside the «Invitar a la mesa» panel): every registered user not already in it, as
 * vellum chips. Tapping one adds them as a player and refreshes the server-rendered table (which also drops them from this
 * list). A failed add surfaces a translated error.
 *
 * @param {AddPlayerPickerProps} props - The campaign and the assignable users.
 * @returns {JSX.Element} The add-player control.
 */
export default function AddPlayerPicker({
  campaignId,
  candidates,
}: AddPlayerPickerProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  /**
   * Adds the given user to the campaign and, on success, refreshes the roster.
   * On failure it keeps the picker open and shows the error.
   *
   * @param {string} userId - Id of the user to add.
   */
  async function handleAdd(userId: string) {
    setPendingUserId(userId);
    setErrorKey(null);

    try {
      const response = await fetch(`/api/campaigns/${campaignId}/players`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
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
      setPendingUserId(null);
    }
  }

  return (
    <div>
      {candidates.length === 0 ? (
        <p className="text-ui text-ink-muted">
          {t("campaigns.players.noneToAdd")}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {candidates.map((user) => (
            <Button
              variant="secondary"
              key={user.id}
              onClick={() => handleAdd(user.id)}
              disabled={pendingUserId !== null}
            >
              {pendingUserId === user.id ? t("common.loading") : user.name}
            </Button>
          ))}
        </div>
      )}

      {errorKey ? (
        <p className="mt-3 text-ui text-n" role="alert">
          {t(errorKey)}
        </p>
      ) : null}
    </div>
  );
}
