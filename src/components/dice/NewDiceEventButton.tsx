"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import DiceEventFormModal from "@/components/dice/DiceEventFormModal";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import type { DiceEventCampaignContext } from "@/lib/diceEventService";

interface NewDiceEventButtonProps {
  /** Campaigns the user can log into. */
  campaigns: DiceEventCampaignContext[];
  /** Id of the signed-in user. */
  viewerId: string;
  /** "YYYY-MM-DD" of today. */
  today: string;
  /** The log's main button, which floats over the page on a phone; otherwise a quiet one (the empty state's). */
  main?: boolean;
}

/**
 * «Anotar»: opens the form to log a critical or a fumble. As the log's main action (RW-18) it is a floating button at the
 * bottom right of a phone's screen (under the panels and the toast) and an ordinary primary button from `md`.
 *
 * @param {NewDiceEventButtonProps} props
 * @returns {JSX.Element}
 */
export default function NewDiceEventButton({ campaigns, viewerId, today, main = false }: NewDiceEventButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant={main ? "primary" : "secondary"}
        onClick={() => setOpen(true)}
        className={main ? "gap-2 max-md:fixed max-md:bottom-4 max-md:right-4 max-md:z-[4] max-md:shadow-lg" : "gap-2"}
      >
        <Icon name="plus" />
        {t("diceEvents.add")}
      </Button>
      {open ? (
        <DiceEventFormModal campaigns={campaigns} viewerId={viewerId} today={today} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
