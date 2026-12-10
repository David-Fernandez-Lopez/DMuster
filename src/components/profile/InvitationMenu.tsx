"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Menu from "@/components/ui/Menu";
import { useConfirmAction } from "@/components/ui/useConfirmAction";

interface InvitationMenuProps {
  invitationId: string;
  /** The invited address, for the dialogs' questions. */
  email: string;
  /** Revokes the link and creates a fresh one; the section shows its progress and its error. */
  onRegenerate: () => Promise<void>;
  /** Whether a regeneration is running (disables the menu's actions). */
  regenerating: boolean;
}

/**
 * The ⋯ menu of a pending invitation (RW-11): «Reenviar» (a fresh link) and «Cancelar invitación». Both make
 * the current link stop working, so both ask first through a `ConfirmDialog`. Revoking shows a translated
 * failure (e.g. it was just accepted) inside its dialog; regenerating closes its dialog as soon as it is
 * confirmed and the section reports the outcome, since the row itself is replaced on success.
 *
 * @param {InvitationMenuProps} props
 * @returns {JSX.Element}
 */
export default function InvitationMenu({
  invitationId,
  email,
  onRegenerate,
  regenerating,
}: InvitationMenuProps) {
  const { t } = useTranslation();
  const revoke = useConfirmAction("invitations.errors.unknown");
  const [regenerateOpen, setRegenerateOpen] = useState(false);

  return (
    <>
      <Menu
        label={t("menu.invitation", { email })}
        items={[
          {
            label: t("confirm.regenerateInvitation.action"),
            onSelect: () => setRegenerateOpen(true),
          },
          { label: t("confirm.revokeInvitation.action"), destructive: true, onSelect: revoke.openDialog },
        ]}
        className="shrink-0"
      />
      <ConfirmDialog
        open={regenerateOpen}
        title={t("confirm.regenerateInvitation.title", { email })}
        impact={t("confirm.regenerateInvitation.impact")}
        confirmLabel={t("confirm.regenerateInvitation.action")}
        onConfirm={() => {
          setRegenerateOpen(false);
          void onRegenerate();
        }}
        onCancel={() => setRegenerateOpen(false)}
        pending={regenerating}
      />
      <ConfirmDialog
        open={revoke.open}
        title={t("confirm.revokeInvitation.title", { email })}
        impact={t("confirm.revokeInvitation.impact")}
        confirmLabel={t("confirm.revokeInvitation.action")}
        onConfirm={() =>
          void revoke.run(() => fetch(`/api/invitations/${invitationId}`, { method: "DELETE" }))
        }
        onCancel={revoke.close}
        pending={revoke.pending}
        error={revoke.error}
      />
    </>
  );
}
