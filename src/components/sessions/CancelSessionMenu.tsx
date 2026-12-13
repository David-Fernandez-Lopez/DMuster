"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Menu, { type MenuItem } from "@/components/ui/Menu";
import { useConfirmAction } from "@/components/ui/useConfirmAction";
import { toUtcDate } from "@/lib/date";
import { natSays } from "@/lib/fairy/quips";

interface CancelSessionMenuProps {
  sessionId: string;
  /** The session's day, "YYYY-MM-DD", for the dialog's question. */
  date: string;
  /** How many members are signed up, for the impact line. */
  attendeeCount: number;
  /** Campaign members offered as the optional "whose plans changed" cause. */
  members: { userId: string; name: string }[];
  /** Other entries of the menu, above the destructive one. */
  extraItems?: MenuItem[];
  /** Layout utilities for the ⋯ trigger. */
  className?: string;
}

/**
 * The ⋯ menu of a confirmed session for its DMs (RW-11), whose destructive entry «Cancelar partida» asks
 * through a `ConfirmDialog` (a soft delete: the row survives with `cancelledAt` set). Shared by the day
 * modal's campaign card and the "Próximas partidas" card. A failed cancel (the DM role was lost mid-session
 * → 403, already cancelled → 404) shows its translated reason inside the dialog.
 *
 * The dialog also offers an optional "whose plans changed?" select, sent as `causeUserId` and kept for the
 * statistics view.
 *
 * @param {CancelSessionMenuProps} props
 * @returns {JSX.Element}
 */
export default function CancelSessionMenu({
  sessionId,
  date,
  attendeeCount,
  members,
  extraItems = [],
  className,
}: CancelSessionMenuProps) {
  const { t, i18n } = useTranslation();
  const action = useConfirmAction("sessions.errors.unknown");
  const [causeUserId, setCauseUserId] = useState("");

  const dateLabel = new Intl.DateTimeFormat(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(toUtcDate(date));

  return (
    <>
      <Menu
        label={t("menu.session")}
        items={[
          ...extraItems,
          { label: t("confirm.cancelSession.action"), destructive: true, onSelect: action.openDialog },
        ]}
        className={className}
      />
      <ConfirmDialog
        open={action.open}
        title={t("confirm.cancelSession.title", { date: dateLabel })}
        impact={t("confirm.cancelSession.impact", { count: attendeeCount })}
        confirmLabel={t("confirm.cancelSession.action")}
        onConfirm={() =>
          void action.run(() =>
            fetch(`/api/sessions/${sessionId}`, {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ causeUserId: causeUserId || null }),
            }),
            () => natSays("sessionCancelled"),
          )
        }
        onCancel={action.close}
        pending={action.pending}
        error={action.error}
      >
        <label className="flex flex-col gap-1 text-help text-ink-muted">
          {t("sessions.cancelCause")}
          <select
            value={causeUserId}
            onChange={(event) => setCauseUserId(event.target.value)}
            disabled={action.pending}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui text-ink"
          >
            <option value="">{t("sessions.cancelCauseNone")}</option>
            {members.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
      </ConfirmDialog>
    </>
  );
}
