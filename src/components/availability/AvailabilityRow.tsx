"use client";

import { useTranslation } from "react-i18next";

import AvailabilityToggle, { type ResponseStatus } from "@/components/availability/AvailabilityToggle";
import { toUtcDate } from "@/lib/date";

interface AvailabilityRowProps {
  /** The eligible day this row answers, "YYYY-MM-DD". */
  date: string;
  /** What the day is called, when it is a named holiday (RW-31). */
  holidayName?: string | null;
  /** Tags of the campaigns whose session that day the user attends. */
  playing: string[];
  /** The user's current stored response for the day, or `null` when pending. */
  initialStatus: ResponseStatus;
  /** Just answered in «Pendientes»: dimmed, saying so, and about to collapse. */
  leaving: boolean;
  onPersisted: (date: string, status: ResponseStatus) => void;
  /** The Undo toast's words while answering takes the row away. */
  toastMessage?: (answer: string) => string | null;
}

/**
 * One day of «Mi disponibilidad» (RW-22): the short date, under it only what changes the answer («Ya juegas VK»), and the four
 * answers. Where the row is too narrow for both, the date goes above. Dates are formatted in UTC, as they are stored.
 *
 * @param {AvailabilityRowProps} props
 * @returns {JSX.Element}
 */
export default function AvailabilityRow({ date, holidayName = null, playing, initialStatus, leaving, onPersisted, toastMessage }: AvailabilityRowProps) {
  const { t, i18n } = useTranslation();
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: "short", timeZone: "UTC" }).format(toUtcDate(date));
  const label = `${weekday.charAt(0).toUpperCase()}${weekday.slice(1).replace(".", "")} ${Number(date.slice(8))}`;

  return (
    <li
      data-day={date}
      data-leaving={leaving || undefined}
      className="dm-row @container border-b-[1px] border-border last:border-b-0"
    >
      <div className="flex min-h-0 flex-col gap-1 py-1.5 @[19rem]:flex-row @[19rem]:items-center @[19rem]:gap-2">
        <div className="shrink-0 @[19rem]:w-[4.5rem]">
          <p className="text-ui font-bold text-ink">{label}</p>
          {holidayName ? (
            <p data-holiday-name className="text-label font-bold text-ink-muted">{holidayName}</p>
          ) : null}
          {leaving ? (
            <p className="text-label font-bold text-ink-muted">{t("availability.answered")}</p>
          ) : playing.length > 0 ? (
            <p className="text-label font-bold text-brand">{t("availability.playing", { tags: playing.join(", ") })}</p>
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <AvailabilityToggle
            date={date}
            initialStatus={initialStatus}
            onPersisted={onPersisted}
            toastMessage={toastMessage}
            layout="stack"
          />
        </div>
      </div>
    </li>
  );
}
