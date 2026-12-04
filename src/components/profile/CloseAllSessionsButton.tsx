"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { closeAllSessions } from "@/app/(app)/profile/actions";
import Button from "@/components/ui/Button";

/**
 * Settings row that signs the account out of every device at once, behind a
 * two-step confirmation.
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
 * @returns {JSX.Element} The close-all-sessions row.
 */
export default function CloseAllSessionsButton() {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="font-medium text-ink">{t("profile.sessions.label")}</p>
          <p className="mt-1 text-ui text-ink-muted">{t("profile.sessions.hint")}</p>
        </div>
        {confirming ? null : (
          <Button
            variant="secondary"
            onClick={() => setConfirming(true)}
            className="shrink-0"
          >
            {t("profile.sessions.closeAll")}
          </Button>
        )}
      </div>

      {confirming ? (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-ui text-ink">{t("profile.sessions.confirm")}</p>
          <div className="flex items-center gap-2">
            <form action={closeAllSessions}>
              <Button variant="dangerSolid" type="submit">
                {t("profile.sessions.confirmYes")}
              </Button>
            </form>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
