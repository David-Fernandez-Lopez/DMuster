"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import StatusPill from "@/components/date/StatusPill";
import type { SessionMemberDto } from "@/lib/confirmedSessionService";
import Icon from "@/components/ui/Icon";
import { useToast } from "@/components/ui/toast/ToastProvider";

/** One member of a session's campaign, with whether they currently attend it. */
export type AttendeeListMember = SessionMemberDto & { isAttending: boolean };

interface AttendeeControlsProps {
  /** The confirmed session attendees are being managed for. */
  sessionId: string;
  /** Every campaign member, split into attending / not attending below. */
  members: AttendeeListMember[];
  /** Whether the viewer is a DM of the session's campaign — gates the +/- controls. */
  viewerIsDm: boolean;
}

interface AttendeeRowProps {
  member: AttendeeListMember;
  /**
   * Present only for a DM viewer — renders the +/- icon button. `disabled`
   * blocks it for a reason other than a request in flight, explained by `hint`.
   */
  action: {
    /** The icon of the button: "minus" removes, "plus" adds. */
    icon: "plus" | "minus";
    label: string;
    pending: boolean;
    disabled?: boolean;
    hint?: string;
    onClick: () => void;
  } | null;
}

/**
 * One member's row inside the attendee list: an avatar initial, the member's
 * name, a "Máster" badge for DMs, their status pill (or "Juega en AC" when they
 * already play another campaign's session that day), and — for a DM viewer —
 * an add/remove icon button. Mirrors `PlayerStatusRow`'s visual language but
 * with a real interactive slot instead of its chevron-aligning spacer.
 *
 * @param {AttendeeRowProps} props
 * @returns {JSX.Element}
 */
function AttendeeRow({ member, action }: AttendeeRowProps) {
  const { t } = useTranslation();
  const initial = member.name.charAt(0).toUpperCase();

  return (
    <div className="flex items-center gap-2 py-1.5">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-help font-semibold text-brand"
      >
        {initial}
      </span>
      <span className="min-w-0 flex-1 truncate text-help text-ink">{member.name}</span>
      {member.isDm ? (
        <span className="shrink-0 rounded-[var(--radius-control)] bg-brand-soft px-1.5 py-0.5 text-label font-semibold uppercase tracking-wide text-brand">
          {t("date.dmBadge")}
        </span>
      ) : null}
      <StatusPill status={member.status} busyIn={member.busyIn} />
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.pending || action.disabled}
          title={action.hint}
          aria-label={`${action.label} ${member.name}`}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-ui font-semibold text-ink-muted transition-colors hover:border-brand hover:text-brand disabled:opacity-60"
        >
          <Icon name={action.icon} className="h-3.5 w-3.5" />
        </button>
      ) : (
        <span aria-hidden="true" className="h-6 w-6 shrink-0" />
      )}
    </div>
  );
}

/**
 * The attendee list of a confirmed session (roadmap #22): a "Juegan: N"
 * header, one row per attending member with a "−" remove button (DM only),
 * then — when the campaign has non-attending members — a greyed-out
 * "No juegan" section with a "+" add button (DM only) per row — disabled, with
 * a tooltip, for a member the calendar already knows plays another campaign's
 * session that day. A shared inline error surfaces any other blocked
 * add/remove (e.g. a conflict "Próximas partidas" could not foresee). Renders
 * read-only rows (no buttons) for a non-DM viewer.
 *
 * @param {AttendeeControlsProps} props
 * @returns {JSX.Element}
 */
export default function AttendeeControls({
  sessionId,
  members,
  viewerIsDm,
}: AttendeeControlsProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  // A set, not one id. Every row stays clickable while another is in flight —
  // the rows are independent and that is deliberate — so a single scalar was
  // wrong twice over: starting a second mutation overwrote the first one's id,
  // and whichever finished first cleared the flag for both, un-disabling a row
  // still waiting on its response and inviting a double submit.
  const [pendingUserIds, setPendingUserIds] = useState<ReadonlySet<string>>(new Set());
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorParams, setErrorParams] = useState<
    Record<string, string> | undefined
  >();

  const attending = members.filter((member) => member.isAttending);
  const notAttending = members.filter((member) => !member.isAttending);

  /**
   * Adds or removes one member, clearing/reporting the shared inline error.
   *
   * @param {string} userId - The target member.
   * @param {"add" | "remove"} action - Which mutation to perform.
   */
  async function mutate(userId: string, action: "add" | "remove") {
    // Ignore a repeat tap on a row that is already working.
    if (pendingUserIds.has(userId)) {
      return;
    }
    setPendingUserIds((current) => new Set(current).add(userId));
    setErrorKey(null);
    setErrorParams(undefined);

    try {
      const response = await send(userId, action);

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "sessions.errors.unknown");
        setErrorParams(body?.params);
        return;
      }

      router.refresh();
      const name = members.find((member) => member.userId === userId)?.name ?? "";
      const inverse = action === "add" ? "remove" : "add";
      toast.show({
        message: t(action === "add" ? "toast.attendeeAdded" : "toast.attendeeRemoved", { name }),
        undoFailedMessage: t("toast.undoFailed"),
        onUndo: async () => {
          const undone = await send(userId, inverse);
          if (!undone.ok) {
            throw new Error(`Could not ${inverse} the attendee (${undone.status})`);
          }
          router.refresh();
        },
      });
    } catch {
      setErrorKey("sessions.errors.unknown");
    } finally {
      setPendingUserIds((current) => {
        const next = new Set(current);
        next.delete(userId);
        return next;
      });
    }
  }

  /**
   * Sends one add or remove request.
   *
   * @param {string} userId - The target member.
   * @param {"add" | "remove"} action - Which mutation.
   * @returns {Promise<Response>} The API's response.
   */
  function send(userId: string, action: "add" | "remove"): Promise<Response> {
    return action === "add"
      ? fetch(`/api/sessions/${sessionId}/attendees`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId }),
        })
      : fetch(`/api/sessions/${sessionId}/attendees/${userId}`, { method: "DELETE" });
  }

  return (
    <div
      className="flex flex-col gap-1"
      role="group"
      aria-label={t("sessions.attendees")}
    >
      <p className="text-help font-semibold uppercase tracking-wide text-ink-muted">
        {t("sessions.attendeesCount", { count: attending.length })}
      </p>
      <div className="flex flex-col">
        {attending.map((member) => (
          <AttendeeRow
            key={member.userId}
            member={member}
            action={
              viewerIsDm
                ? {
                    icon: "minus",
                    label: t("sessions.removeAttendee"),
                    pending: pendingUserIds.has(member.userId),
                    onClick: () => mutate(member.userId, "remove"),
                  }
                : null
            }
          />
        ))}
      </div>

      {notAttending.length > 0 ? (
        <>
          <p className="mt-1 text-help font-semibold uppercase tracking-wide text-ink-muted">
            {t("sessions.notAttending")}
          </p>
          <div className="flex flex-col opacity-50">
            {notAttending.map((member) => (
              <AttendeeRow
                key={member.userId}
                member={member}
                action={
                  viewerIsDm
                    ? {
                        icon: "plus",
                        label: t("sessions.addAttendee"),
                        pending: pendingUserIds.has(member.userId),
                        // Already playing another campaign's session that
                        // day: the server would refuse the add as a conflict.
                        disabled: Boolean(member.busyIn),
                        hint: member.busyIn
                          ? t("sessions.busyCannotAdd", {
                              campaign: member.busyIn.campaignName,
                            })
                          : undefined,
                        onClick: () => mutate(member.userId, "add"),
                      }
                    : null
                }
              />
            ))}
          </div>
        </>
      ) : null}

      {errorKey ? (
        <p className="text-ui text-n" role="alert">
          {t(errorKey, errorParams)}
        </p>
      ) : null}
    </div>
  );
}
