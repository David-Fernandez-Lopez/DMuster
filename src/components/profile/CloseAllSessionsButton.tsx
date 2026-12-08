"use client";

import { useState, useTransition } from "react";
import { useTranslation } from "react-i18next";

import { closeAllSessions } from "@/app/(app)/profile/actions";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

/**
 * Settings row that signs the account out of every device at once, behind a
 * `ConfirmDialog` (RW-11).
 *
 * This is the application's answer to "someone else may be signed in as me".
 * There was none: sessions are database rows the app never listed and never
 * deleted, and a session that gets used now and then never actually expires, so
 * one obtained months ago still works. The only way to end one used to be an
 * operator running SQL.
 *
 * The confirmation exists because the current device goes with the rest — this
 * ends the session running the page.
 *
 * @param {{ sessionCount: number }} props - Sessions still open, this one included.
 * @returns {JSX.Element} The close-all-sessions row.
 */
export default function CloseAllSessionsButton({ sessionCount }: { sessionCount: number }) {
  const { t } = useTranslation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-ui text-ink-muted">{t("profile.sessions.open", { count: sessionCount })}</p>
        <Button variant="danger" onClick={() => setDialogOpen(true)} className="shrink-0">
          {t("profile.sessions.closeAll")}
        </Button>
      </div>

      <ConfirmDialog
        open={dialogOpen}
        title={t("confirm.closeSessions.title")}
        impact={t("confirm.closeSessions.impact")}
        confirmLabel={t("confirm.closeSessions.action")}
        onConfirm={() => startTransition(() => closeAllSessions())}
        onCancel={() => setDialogOpen(false)}
        pending={isPending}
      />
    </div>
  );
}
