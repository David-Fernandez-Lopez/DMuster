"use client";

import { useState } from "react";

import CharacterFormModal, { type CharacterFormMode } from "./CharacterFormModal";
import type { UnassignedEntryCount } from "@/lib/characterService";
import Button from "@/components/ui/Button";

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
  /** Looks like a link instead of a button, or is just the pencil (its name is `ariaLabel` or `label`). */
  variant?: "button" | "link" | "icon";
}

/**
 * Button that opens the character modal in the given mode. Lets server
 * components (campaign summary, players page) offer the character actions.
 *
 * @param {CharacterButtonProps} props
 * @returns {JSX.Element}
 */
export default function CharacterButton({ label, ariaLabel, variant = "button", ...modal }: CharacterButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {variant === "icon" ? (
        <Button variant="icon" icon="pencil" label={ariaLabel ?? label} onClick={() => setOpen(true)} className="shrink-0" />
      ) : variant === "link" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={ariaLabel}
          className="min-h-[44px] text-ui font-semibold text-brand hover:underline"
        >
          {label}
        </button>
      ) : (
        <Button variant="secondary" onClick={() => setOpen(true)} aria-label={ariaLabel}>
          {label}
        </Button>
      )}
      {open ? <CharacterFormModal {...modal} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
