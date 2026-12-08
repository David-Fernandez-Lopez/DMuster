"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import StatusChoice from "@/components/ui/StatusChoice";
import type { ResponseStatus as StoredResponseStatus } from "@/lib/viability";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { toUtcDate } from "@/lib/date";

/** The user's response for a day, or `null` when unanswered (pending "T"). */
export type ResponseStatus = StoredResponseStatus | null;

/** A selectable answer (everything except the cleared/pending `null`). */
type AnswerChoice = Exclude<ResponseStatus, null>;

/** The four answer buttons, in display order (Sí / Sí (Online) / Tal vez / No). */
const OPTIONS: ReadonlyArray<{
  value: AnswerChoice;
  /** The full name, for assistive technology. */
  labelKey: string;
  /** The short word shown beside (or under) the icon. */
  shortKey: string;
  /** The status the button stands for: its icon and its fill. */
  status: "S" | "O" | "T" | "N";
}> = [
  { value: "YES", labelKey: "availability.yes", shortKey: "availability.short.yes", status: "S" },
  { value: "ONLINE", labelKey: "availability.online", shortKey: "availability.short.online", status: "O" },
  { value: "MAYBE", labelKey: "availability.maybe", shortKey: "availability.short.maybe", status: "T" },
  { value: "NO", labelKey: "availability.no", shortKey: "availability.short.no", status: "N" },
];

interface AvailabilityToggleProps {
  /** The day this toggle answers, "YYYY-MM-DD". */
  date: string;
  /** The user's current stored response, or `null` when pending. */
  initialStatus: ResponseStatus;
  /**
   * Notified after a change is confirmed server-side, with the new status
   * (`null` when cleared). Lets a parent keep its pending/answered view in sync
   * without a server roundtrip.
   */
  onPersisted?: (date: string, status: ResponseStatus) => void;
  /** `stack` keeps the word under the icon (the rows of «Mi disponibilidad»); `auto` decides by width. */
  layout?: "auto" | "stack";
  /** A different Undo toast for an answer, given its short word; `null` keeps the usual one. */
  toastMessage?: (answer: string) => string | null;
}

/**
 * Four large Sí/Sí (Online)/Tal vez/No buttons for setting the current user's
 * own availability on a day. Tapping a button selects that answer; tapping the
 * already-active one clears it (back to pending). The change is applied
 * optimistically, then persisted through the availability API; a failed request
 * reverts the button and shows the translated error. Shared by the "Mi
 * disponibilidad" cards and the calendar day modal — the response is global, so
 * it applies to every campaign the player belongs to.
 *
 * Four columns always. In each button the short word sits beside the icon when the
 * toggle is at least 384px wide (the day modal) and under it when narrower (a
 * 360px phone, the desktop cards), so "Online" never wraps (`StatusChoice`).
 *
 * @param {AvailabilityToggleProps} props - The day, its current status, and an
 *   optional persisted callback.
 * @returns {JSX.Element} The Sí/Sí (Online)/Tal vez/No toggle.
 */
export default function AvailabilityToggle({
  date,
  initialStatus,
  onPersisted,
  layout = "auto",
  toastMessage,
}: AvailabilityToggleProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [status, setStatus] = useState<ResponseStatus>(initialStatus);
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  /**
   * Sends one answer to the API: `PUT` for a status, `DELETE` to clear it.
   *
   * @param {ResponseStatus} target - The answer to store, or `null` to clear it.
   * @returns {Promise<{ ok: boolean; errorKey?: string }>} Whether it was stored, and why not.
   */
  async function send(target: ResponseStatus): Promise<{ ok: boolean; errorKey?: string }> {
    try {
      const response = await fetch(`/api/availability/${date}`, {
        method: target === null ? "DELETE" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: target === null ? undefined : JSON.stringify({ status: target }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        return { ok: false, errorKey: body?.error ?? "availability.errors.unknown" };
      }
      return { ok: true };
    } catch {
      return { ok: false, errorKey: "availability.errors.unknown" };
    }
  }

  /**
   * Applies a tap on an answer button: re-tapping the active answer clears it.
   * Updates the button immediately (optimistic), then persists the change,
   * reverting to the previous value if the request fails. On success an Undo
   * toast offers to put the previous answer back, on the server too.
   *
   * @param {AnswerChoice} choice - The tapped answer.
   */
  async function handleSelect(choice: AnswerChoice) {
    const target: ResponseStatus = choice === status ? null : choice;
    const previous = status;

    setStatus(target);
    setErrorKey(null);
    setIsPending(true);

    const result = await send(target);
    setIsPending(false);
    if (!result.ok) {
      setStatus(previous);
      setErrorKey(result.errorKey ?? "availability.errors.unknown");
      return;
    }

    onPersisted?.(date, target);
    const dateLabel = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short", timeZone: "UTC" }).format(
      toUtcDate(date),
    );
    const option = OPTIONS.find((candidate) => candidate.value === target);
    toast.show({
      message: option
        ? toastMessage?.(t(option.shortKey)) ?? t("toast.answered", { answer: t(option.labelKey), date: dateLabel })
        : t("toast.cleared", { date: dateLabel }),
      undoFailedMessage: t("toast.undoFailed"),
      onUndo: async () => {
        const undone = await send(previous);
        if (!undone.ok) {
          throw new Error(undone.errorKey);
        }
        setStatus(previous);
        onPersisted?.(date, previous);
      },
    });
  }

  return (
    <div className="@container">
      <div className="grid grid-cols-4 gap-2">
        {OPTIONS.map((option) => (
          <StatusChoice
            key={option.value}
            status={option.status}
            pressed={status === option.value}
            label={t(option.labelKey)}
            shortLabel={t(option.shortKey)}
            disabled={isPending}
            onPress={() => handleSelect(option.value)}
            layout={layout}
          />
        ))}
      </div>
      {errorKey ? (
        <p className="mt-2 text-ui text-n" role="alert">
          {t(errorKey)}
        </p>
      ) : null}
    </div>
  );
}
