"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { ResponseStatus as AnswerStatus } from "@/components/availability/AvailabilityToggle";
import CalendarFilters from "@/components/calendar/CalendarFilters";
import CalendarGrid from "@/components/calendar/CalendarGrid";
import CalendarLegend from "@/components/calendar/CalendarLegend";
import CalendarList from "@/components/calendar/CalendarList";
import DayAvailabilityModal from "@/components/calendar/DayAvailabilityModal";
import Panel from "@/components/ui/Panel";
import {
  DEFAULT_VIABILITIES,
  getServerFiltersSnapshot,
  getStoredFiltersSnapshot,
  isDefaultViabilities,
  parseStoredSelection,
  subscribeCalendarFilters,
  writeStoredSelection,
} from "@/lib/calendarFilterStorage";
import type {
  CalendarCampaign,
  CalendarMaster,
  CampaignDayViability,
  ForeignSessionDto,
} from "@/lib/calendarService";
import type { ResponseStatus, Viability } from "@/lib/viability";
import Button from "@/components/ui/Button";
import ButtonLink from "@/components/ui/ButtonLink";
import SegmentedControl from "@/components/ui/SegmentedControl";
import WoodFrame from "@/components/ui/WoodFrame";
import { dayChips, groupListDays } from "@/lib/calendarView";
import { monthDays } from "@/lib/date";
import {
  getCalendarViewSnapshot,
  getServerCalendarViewSnapshot,
  subscribeCalendarView,
  writeCalendarView,
  type CalendarViewName,
} from "@/lib/calendarViewStorage";

type CalendarBoardProps = {
  /** The visible month, "YYYY-MM". */
  month: string;
  /** Monday-first grid days from `monthGridDays(month)`. */
  days: string[];
  /** Holiday dates as "YYYY-MM-DD" strings, for eligibility. */
  holidays: string[];
  /** What each named holiday is called, by day (RW-31). */
  holidayNames: Record<string, string>;
  /** Today's date, "YYYY-MM-DD", for the today ring. */
  today: string;
  /** Active locale for localized weekday headers. */
  locale: string;
  /** The user's stored responses across the grid range, keyed by day. */
  initialResponses: Record<string, ResponseStatus>;
  /** The user's campaigns, for the campaign filter. */
  campaigns: CalendarCampaign[];
  /** The distinct DMs across those campaigns, for the master filter. */
  masters: CalendarMaster[];
  /** Per eligible date, the viability of each of the user's campaigns. */
  viabilityByDate: Record<string, CampaignDayViability[]>;
  /** Per eligible date, the sessions of campaigns the user is not in. */
  foreignSessionsByDate: Record<string, ForeignSessionDto[]>;
  /** The logged-in user's id, threaded down to the day modal for DM checks. */
  currentUserId: string;
  /** The server-rendered month selector, on the wooden frame. */
  children: React.ReactNode;
};

/**
 * The calendar (RW-20): the wooden frame with the month, Lista / Mes and «Filtros», and under it the chosen view and the day's
 * panel. With no stored choice the server renders both views and CSS shows the list on a phone and the month from `md`.
 *
 * Filters (campaigns, masters, viability tiers and other campaigns' sessions) are kept in `localStorage` and read through
 * `useSyncExternalStore`; untouched, only the viable tiers show. The current month's list starts today, with the earlier days
 * behind a button. A live `responses` map keeps a reopened day fresh, and after an answer the server data is refreshed. The
 * page remounts this per month (`key={month}`).
 *
 * @param {CalendarBoardProps} props
 * @returns {JSX.Element}
 */
export default function CalendarBoard({
  month,
  days,
  holidays,
  holidayNames,
  today,
  locale,
  initialResponses,
  campaigns,
  masters,
  viabilityByDate,
  foreignSessionsByDate,
  currentUserId,
  children,
}: CalendarBoardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [responses, setResponses] = useState(initialResponses);
  const [showPast, setShowPast] = useState(false);
  const view = useSyncExternalStore(subscribeCalendarView, getCalendarViewSnapshot, getServerCalendarViewSnapshot);
  const holidaySet = useMemo(() => new Set(holidays), [holidays]);

  const allCampaignIds = useMemo(
    () => campaigns.map((campaign) => campaign.id),
    [campaigns],
  );
  const allMasterIds = useMemo(
    () => masters.map((master) => master.userId),
    [masters],
  );

  const raw = useSyncExternalStore(
    subscribeCalendarFilters,
    getStoredFiltersSnapshot,
    getServerFiltersSnapshot,
  );
  const {
    campaignIds: activeCampaignIds,
    masterIds: activeMasterIds,
    viabilities: activeViabilities,
    showForeignSessions,
  } = useMemo(
    () => parseStoredSelection(raw, allCampaignIds, allMasterIds),
    [raw, allCampaignIds, allMasterIds],
  );

  /**
   * Persists a full new selection, defaulting each dimension to its current
   * value so a caller need only pass the dimension it changed.
   *
   * @param {Partial<{ campaignIds: Set<string>; masterIds: Set<string>; viabilities: Set<Viability>; showForeignSessions: boolean }>} next - The changed dimension(s).
   */
  function persist(next: {
    campaignIds?: Set<string>;
    masterIds?: Set<string>;
    viabilities?: Set<Viability>;
    showForeignSessions?: boolean;
  }) {
    writeStoredSelection(
      {
        campaignIds: next.campaignIds ?? activeCampaignIds,
        masterIds: next.masterIds ?? activeMasterIds,
        viabilities: next.viabilities ?? activeViabilities,
        showForeignSessions: next.showForeignSessions ?? showForeignSessions,
      },
      allCampaignIds,
      allMasterIds,
    );
  }

  function toggleViability(viability: Viability) {
    const next = new Set(activeViabilities);
    if (next.has(viability)) {
      next.delete(viability);
    } else {
      next.add(viability);
    }
    persist({ viabilities: next });
  }

  function clearFilters() {
    persist({
      campaignIds: new Set(allCampaignIds),
      masterIds: new Set(allMasterIds),
      viabilities: new Set(DEFAULT_VIABILITIES),
      showForeignSessions: true,
    });
  }

  // How many dimensions are narrowed — drives the trigger's active state/badge.
  // Hiding other campaigns' sessions counts as one.
  const activeDimensions =
    (activeCampaignIds.size !== allCampaignIds.length ? 1 : 0) +
    (activeMasterIds.size !== allMasterIds.length ? 1 : 0) +
    (isDefaultViabilities(activeViabilities) ? 0 : 1) +
    (showForeignSessions ? 0 : 1);

  const filters = { campaignIds: activeCampaignIds, masterIds: activeMasterIds, viabilities: activeViabilities };
  const chipsOf = (iso: string) => dayChips(viabilityByDate[iso] ?? [], filters, allMasterIds.length);
  const foreignOf = (iso: string) => (showForeignSessions ? (foreignSessionsByDate[iso] ?? []) : []);

  /** What a list row says of a day with nothing to show. */
  function emptyLine(): string {
    if (campaigns.length === 0) return "";
    return t(activeDimensions > 0 ? "calendar.list.nothingFiltered" : "calendar.list.none");
  }

  /** Keeps the answers map fresh after the panel saves, then re-reads the viability. */
  function handlePersisted(date: string, status: AnswerStatus) {
    setResponses((current) => {
      const next = { ...current };
      if (status === null) delete next[date];
      else next[date] = status;
      return next;
    });
    router.refresh();
  }

  const current = month === today.slice(0, 7);
  const inMonth = monthDays(month);
  const listed = current && !showPast ? inMonth.filter((iso) => iso >= today) : inMonth;
  const hasPast = current && groupListDays(inMonth.filter((iso) => iso < today), holidaySet).length > 0;

  const segmented = (
    <SegmentedControl
      label={t("calendar.view.label")}
      value={view ?? ""}
      onChange={(value) => writeCalendarView(value as CalendarViewName)}
      options={[
        { value: "list", label: t("calendar.view.list") },
        { value: "month", label: t("calendar.view.month") },
      ]}
    />
  );
  const filterButton =
    campaigns.length > 0 ? (
      <Button variant={activeDimensions > 0 ? "primary" : "secondary"} onClick={() => setFiltersOpen(true)}>
        {t("calendar.filter.button")}
        {activeDimensions > 0 ? ` (${activeDimensions})` : ""}
      </Button>
    ) : null;

  /* Until the choice is known (server render) the width decides which one is seen. */
  const monthOnly = view === null ? "hidden md:block" : "";
  const listOnly = view === null ? "md:hidden" : "";

  return (
    <>
      <WoodFrame
        className="!p-2 md:!p-5"
        fairyPerch="calendar-frame"
        fairyPerchSide="top-right"
        header={
          <>
            {children}
            {/* On a phone, under the month and above the days: «Hoy» and «Filtros» on one line, Lista / Mes on the next. */}
            <div className="flex items-center gap-2 max-md:w-full max-md:flex-col md:ml-auto">
              <div className="grid w-full grid-cols-2 gap-2 md:hidden">
                <ButtonLink variant="secondary" href="/" className="w-full">
                  {t("calendar.today")}
                </ButtonLink>
                {filterButton ? <span className="flex min-w-0 [&>*]:w-full">{filterButton}</span> : null}
              </div>
              <div className="flex max-md:w-full max-md:[&>*]:w-full max-md:[&_button]:flex-1 max-md:[&_button]:justify-center">
                {segmented}
              </div>
              <span className="flex max-md:hidden">{filterButton}</span>
            </div>
          </>
        }
        footer={
          view === "list" ? undefined : (
            <span className={`contents ${view === null ? "max-md:hidden" : ""}`}>
              <CalendarLegend note={t("calendar.legend.monthNote")} />
            </span>
          )
        }
      >
        {view !== "list" ? (
          <div className={monthOnly}>
            <CalendarGrid
              month={month}
              days={days}
              holidays={holidaySet}
              holidayNames={holidayNames}
              today={today}
              locale={locale}
              chipsOf={chipsOf}
              foreignOf={foreignOf}
              onSelect={setSelected}
            />
          </div>
        ) : null}
      </WoodFrame>

      {view !== "month" ? (
        <div className={`mt-3 flex flex-col gap-4 ${listOnly}`}>
          <div className="dm-floating-pill flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-help">
            <CalendarLegend note={t("calendar.legend.listNote")} />
          </div>
          {hasPast ? (
            <Button variant="secondary" onClick={() => setShowPast((shown) => !shown)} className="self-center">
              {t(showPast ? "calendar.list.hidePast" : "calendar.list.showPast")}
            </Button>
          ) : null}
          <CalendarList
            groups={groupListDays(listed, holidaySet)}
            holidayNames={holidayNames}
            locale={locale}
            responses={responses}
            chipsOf={chipsOf}
            foreignOf={foreignOf}
            emptyLine={emptyLine}
            onSelect={setSelected}
          />
        </div>
      ) : null}

      {selected !== null ? (
        <DayAvailabilityModal
          date={selected}
          initialStatus={responses[selected] ?? null}
          detail={viabilityByDate[selected] ?? []}
          foreignSessions={foreignSessionsByDate[selected] ?? []}
          currentUserId={currentUserId}
          onPersisted={handlePersisted}
          onClose={() => setSelected(null)}
        />
      ) : null}

      {filtersOpen ? (
        <Panel
          title={t("calendar.filter.title")}
          onClose={() => setFiltersOpen(false)}
        >
          <CalendarFilters
            campaigns={campaigns}
            masters={masters}
            activeCampaignIds={activeCampaignIds}
            activeMasterIds={activeMasterIds}
            activeViabilities={activeViabilities}
            showForeignSessions={showForeignSessions}
            onChangeCampaigns={(next) => persist({ campaignIds: next })}
            onChangeMasters={(next) => persist({ masterIds: next })}
            onToggleViability={toggleViability}
            onToggleForeignSessions={() =>
              persist({ showForeignSessions: !showForeignSessions })
            }
            onClear={clearFilters}
          />
        </Panel>
      ) : null}
    </>
  );
}
