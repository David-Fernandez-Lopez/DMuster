"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import DiceEventFormModal from "@/components/dice/DiceEventFormModal";
import type { DiceEventCampaignContext } from "@/lib/diceEventService";
import Button from "@/components/ui/Button";

interface NewDiceEventButtonProps {
  /** Campaigns the user can log into. */
  campaigns: DiceEventCampaignContext[];
  /** Id of the signed-in user. */
  viewerId: string;
  /** "YYYY-MM-DD" of today. */
  today: string;
  /** "outline" is the quieter button the empty state uses. */
  variant?: "primary" | "outline";
}

/**
 * Button that opens the "log a crit or fumble" form.
 *
 * @param {NewDiceEventButtonProps} props
 * @returns {JSX.Element}
 */
export default function NewDiceEventButton({
  campaigns,
  viewerId,
  today,
  variant = "primary",
}: NewDiceEventButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      {variant === "outline" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-[44px] rounded-[var(--radius-control)] border border-brand px-3.5 py-2 text-help font-bold text-brand hover:bg-brand-soft"
        >
          {t("diceEvents.add")}
        </button>
      ) : (
        <Button variant="primary" onClick={() => setOpen(true)}>
          {t("diceEvents.add")}
        </Button>
      )}
      {open ? (
        <DiceEventFormModal
          campaigns={campaigns}
          viewerId={viewerId}
          today={today}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
