"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import AvailabilityRow from "@/components/availability/AvailabilityRow";
import {
  type ResponseStatus,
} from "@/components/availability/AvailabilityToggle";
import DayGroupHeading from "@/components/calendar/DayGroupHeading";
import HorizonSelector from "@/components/availability/HorizonSelector";
import SegmentedControl from "@/components/ui/SegmentedControl";
import type { AvailabilityHorizon } from "@/lib/availabilityHorizon";
import { visibleDays, type AvailabilityFilter } from "@/lib/availabilityView";
import { groupListDays } from "@/lib/calendarView";
import { toUtcDate } from "@/lib/date";
import type { ResponseStatus as StoredResponseStatus } from "@/lib/viability";
import EmptyState from "@/components/ui/EmptyState";

/** How long an answered row stays in «Pendientes»: the pause and then the collapse of `.dm-row` in globals.css. */
const LEAVING_MS = 700;

interface AvailabilityListProps {
  /** Upcoming eligible days to show, ascending ("YYYY-MM-DD"). */
  days: string[];
  /** The user's stored responses in range, keyed by day. */
  initialResponses: Record<string, StoredResponseStatus>;
  /** Holiday dates, to group the days. */
  holidays: string[];
  /** What each named holiday is called, by day (RW-31). */
  holidayNames: Record<string, string>;
  /** By day, the tags of the sessions the user attends. */
  playing: Record<string, string[]>;
  /** Months the list covers, as saved on the user's profile. */
  horizon: AvailabilityHorizon;
}

/**
 * Client owner of «Mi disponibilidad» (RW-22): the «Pendientes (n)» / «Todas» tabs, the months select and the days, one row
 * each, grouped by weekend or holiday. It holds a live map of answers so that, in «Pendientes», an answered row says so for a
 * moment, collapses and leaves, without a server refetch; the toast's «Deshacer» brings it back.
 *
 * That map — not the server-rendered prop it starts from — is what seeds each row. A row that left and mounts again (through
 * «Todas», or after Undo) takes its initial value once, at mount; seeding from the original prop showed the answer as it was
 * before this session's changes, and re-tapping the answer a toggle displays clears it, so a stale display turns «confirm what
 * I chose» into «delete what I chose».
 *
 * For the same reason the page keys this list by `horizon`: widening it brings new days and their stored answers, which only a
 * fresh mount takes in.
 *
 * @param {AvailabilityListProps} props
 * @returns {JSX.Element}
 */
export default function AvailabilityList({ days, initialResponses, holidays, holidayNames, playing, horizon }: AvailabilityListProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [filter, setFilter] = useState<AvailabilityFilter>("pending");
  const [responses, setResponses] = useState<Record<string, StoredResponseStatus>>(initialResponses);
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  /**
   * Takes a day off the «on its way out» set.
   *
   * @param {string} date - The day.
   */
  function settle(date: string) {
    clearTimeout(timers.current.get(date));
    timers.current.delete(date);
    setLeaving((current) => {
      const next = new Set(current);
      next.delete(date);
      return next;
    });
  }

  /**
   * Reconciles the answers after a row persists a change: an answer records the day (and, if it was pending, starts its way
   * out); clearing drops it back to pending.
   *
   * @param {string} date - The day that changed, "YYYY-MM-DD".
   * @param {ResponseStatus} status - The persisted status, or `null` if cleared.
   */
  function handlePersisted(date: string, status: ResponseStatus) {
    if (status === null) {
      settle(date);
    } else if (!(date in responses)) {
      setLeaving((current) => new Set(current).add(date));
      clearTimeout(timers.current.get(date));
      timers.current.set(date, setTimeout(() => settle(date), LEAVING_MS));
    }
    setResponses((current) => {
      const next = { ...current };
      if (status === null) {
        delete next[date];
      } else {
        next[date] = status;
      }
      return next;
    });
    // The navigation bar's counter is server-rendered: ask for it again.
    router.refresh();
  }

  const pending = days.filter((day) => !(day in responses)).length;
  const shown = visibleDays(days, responses, filter, leaving);
  const dayName = new Intl.DateTimeFormat(i18n.language, { weekday: "long", day: "numeric", timeZone: "UTC" });

  /**
   * «Sábado 5: Sí. Quedan 11.», for an answer that takes its row away.
   *
   * @param {string} date - The day.
   * @returns {((answer: string) => string) | undefined} `undefined` when the row stays.
   */
  function leavingMessage(date: string) {
    if (filter !== "pending" || date in responses) return undefined;
    const name = dayName.format(toUtcDate(date)).replace(",", "");
    return (answer: string) =>
      t("availability.leftToast", { day: name.charAt(0).toUpperCase() + name.slice(1), answer, count: pending - 1 });
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Tighter on a phone, so the months select fits on the same line. */}
        <div className="flex max-md:[&_button]:px-2">
          <SegmentedControl
            label={t("availability.title")}
            value={filter}
            onChange={(value) => setFilter(value as AvailabilityFilter)}
            options={[
              { value: "pending", label: t("availability.filter.pending", { count: pending }) },
              { value: "all", label: t("availability.filter.all") },
            ]}
          />
        </div>
        <HorizonSelector initialHorizon={horizon} />
      </div>

      {shown.length === 0 ? (
        <div className="mt-6">
          <EmptyState illustration="rune" title={t("availability.allDone")} />
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          {groupListDays(shown, new Set(holidays)).map((group) => (
            <section key={group.days[0]}>
              <DayGroupHeading group={group} locale={i18n.language} />
              <ul className="mt-1.5 rounded-[var(--radius-card)] border border-border bg-bg-elevated px-3">
                {group.days.map((day) => (
                  <AvailabilityRow
                    key={day}
                    date={day}
                    holidayName={holidayNames[day] ?? null}
                    playing={playing[day] ?? []}
                    initialStatus={responses[day] ?? null}
                    leaving={leaving.has(day)}
                    onPersisted={handlePersisted}
                    toastMessage={leavingMessage(day)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
