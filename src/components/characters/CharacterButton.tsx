"use client";

import { useState } from "react";

import CharacterFormModal, { type CharacterFormMode } from "./CharacterFormModal";
import type { UnassignedEntryCount } from "@/lib/characterService";

interface CharacterButtonProps {
  mode: CharacterFormMode;
  campaignId: string;
  campaignName: string;
  player: { userId: string; name: string };
  isOwn: boolean;
  character?: { id: string; name: string; concept: string | null; startedMonth?: string } | null;
  unassigned: UnassignedEntryCount;
  /** Visible text of the button. */
  label: string;
  /** Accessible name when the visible text alone would be ambiguous in a list. */
  ariaLabel?: string;
  /** Looks like a link instead of a button. */
  variant?: "button" | "link";
}

/**
 * Button that opens the character modal in the given mode. Lets server
 * components (campaign card, players page) offer the character actions.
 *
 * @param {CharacterButtonProps} props
 * @returns {JSX.Element}
 */
export default function CharacterButton({ label, ariaLabel, variant = "button", ...modal }: CharacterButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel}
        className={
          variant === "link"
            ? "min-h-[44px] text-ui font-semibold text-brand hover:underline"
            : "btn btn-secondary min-h-[44px] px-3 text-ui font-semibold"
        }
      >
        {label}
      </button>
      {open ? <CharacterFormModal {...modal} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
