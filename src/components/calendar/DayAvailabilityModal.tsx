"use client";

import { useEffect, useId, useRef } from "react";
import { useTranslation } from "react-i18next";

import AvailabilityToggle, {
  type ResponseStatus,
} from "@/components/availability/AvailabilityToggle";
import OtherSessionsList from "@/components/calendar/OtherSessionsList";
import CampaignViabilityCard from "@/components/date/CampaignViabilityCard";
import type {
  CampaignDayViability,
  ForeignSessionDto,
} from "@/lib/calendarService";
import { toUtcDate } from "@/lib/date";
import { useReturnFocusTo } from "@/lib/useReturnFocus";

interface DayAvailabilityModalProps {
  /** The selected day, "YYYY-MM-DD". */
  date: string;
  /** The user's current stored response for the day, or `null` when pending. */
  initialStatus: ResponseStatus;
  /** The user's campaigns' viability for the day (the per-campaign breakdown). */
  detail: CampaignDayViability[];
  /** The day's sessions of campaigns the user is not in ("Otras partidas"). */
  foreignSessions: ForeignSessionDto[];
  /** The logged-in user's id, so each campaign card can tell if they're a DM. */
  currentUserId: string;
  /** Forwarded to the toggle; keeps the calendar's live map in sync. */
  onPersisted: (date: string, status: ResponseStatus) => void;
  /** Called on any close path (Escape, backdrop click, or close button). */
  onClose: () => void;
}

/**
 * Modal for responding to a single calendar day, opened when a day is tapped on
 * the grid. Deliberately **not** a native `showModal()` dialog: that promotes the
 * element to the browser top layer, which paints above everything including the
 * sticky navbar. Instead it is a `fixed` overlay at `z-[5]`, below the navbar's
 * `z-10`, so the navbar stays visible and usable on top while the rest is dimmed.
 *
 * Because it is not top-layer, the affordances `<dialog>` gave for free are
 * reimplemented: Escape and a click on the backdrop call `onClose`; focus moves
 * to the box on mount and is restored to the previously focused element on
 * unmount. `aria-modal="false"` reflects that the navbar is intentionally still
 * reachable (no focus trap). Responding does not auto-close, so the player can
 * adjust their answer. Below the user's own campaign cards, a read-only
 * "Otras partidas este día" section lists other campaigns' sessions that day.
 *
 * @param {DayAvailabilityModalProps} props - The day, current status, the
 *   per-campaign breakdown, other campaigns' sessions, and the persisted/close
 *   callbacks.
 * @returns {JSX.Element} The day availability modal.
 */
export default function DayAvailabilityModal({
  date,
  initialStatus,
  detail,
  foreignSessions,
  currentUserId,
  onPersisted,
  onClose,
}: DayAvailabilityModalProps) {
  const { t, i18n } = useTranslation();
  const boxRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // Focus in on open, back out on close. Kept apart from the Escape listener
  // below: that one has to follow `onClose`, and focus must not — the parent
  // passes an inline arrow and re-renders whenever a response is saved from
  // inside this modal, so sharing the dependency yanked focus off the toggle
  // the person had just tapped, every single time.
  useReturnFocusTo(boxRef);

  // Close on Escape.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const longDate = new Intl.DateTimeFormat(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcDate(date));

  return (
    <div
      className="fixed inset-0 z-[5] overflow-y-auto bg-black/40"
      onClick={(event) => {
        // Only a click on the padded flex wrapper (the backdrop area) closes;
        // clicks inside the box bubble up with a different target.
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="flex min-h-full items-start justify-center p-4 pt-20"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <div
          ref={boxRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          tabIndex={-1}
          className="w-[min(92vw,420px)] rounded-[var(--radius-card)] border border-border bg-bg-elevated text-ink outline-none [font-variant:small-caps]"
        >
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <h2
                id={titleId}
                className="font-display text-section font-semibold text-ink first-letter:uppercase"
              >
                {longDate}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={t("common.close")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-border text-ink-muted transition-colors hover:bg-brand-soft"
              >
                <span aria-hidden="true" className="text-card leading-none">
                  ×
                </span>
              </button>
            </div>

            <div className="mt-4">
              <AvailabilityToggle
                date={date}
                initialStatus={initialStatus}
                onPersisted={onPersisted}
              />
            </div>

            {detail.length > 0 ? (
              <div className="mt-5 grid grid-cols-1 items-start gap-3">
                {detail.map((campaign) => (
                  <CampaignViabilityCard
                    key={campaign.campaignId}
                    date={date}
                    campaign={campaign}
                    currentUserId={currentUserId}
                  />
                ))}
              </div>
            ) : null}

            <OtherSessionsList sessions={foreignSessions} />
          </div>
        </div>
      </div>
    </div>
  );
}
