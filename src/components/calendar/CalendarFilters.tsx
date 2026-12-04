"use client";

import { useTranslation } from "react-i18next";

import MultiSelectFilter from "@/components/calendar/MultiSelectFilter";
import StatusIcon from "@/components/status/StatusIcon";
import { ALL_VIABILITIES } from "@/lib/calendarFilterStorage";
import type {
  CalendarCampaign,
  CalendarMaster,
} from "@/lib/calendarService";
import type { Viability } from "@/lib/viability";
import Icon from "@/components/ui/Icon";

/** Vellum status-chip variant per viability tier for the availability toggles. */
const VIABILITY_CHIP_CLASS: Record<Viability, string> = {
  S: "btn-yes",
  O: "btn-online",
  T: "btn-maybe",
  N: "btn-no",
  B: "btn-busy",
};

interface CalendarFiltersProps {
  /** The user's campaigns, sorted by name. */
  campaigns: CalendarCampaign[];
  /** The distinct DMs across those campaigns, sorted by name. */
  masters: CalendarMaster[];
  /** Selected campaign ids (shown). */
  activeCampaignIds: Set<string>;
  /** Selected master userIds (shown). */
  activeMasterIds: Set<string>;
  /** Selected viability tiers (shown). */
  activeViabilities: Set<Viability>;
  /** Whether other campaigns' sessions show in the grid. */
  showForeignSessions: boolean;
  /** Receives the full next campaign selection. */
  onChangeCampaigns: (next: Set<string>) => void;
  /** Receives the full next master selection. */
  onChangeMasters: (next: Set<string>) => void;
  /** Toggles a viability tier. */
  onToggleViability: (viability: Viability) => void;
  /** Shows or hides other campaigns' sessions. */
  onToggleForeignSessions: () => void;
  /** Resets every dimension to "all shown" (no filter). */
  onClear: () => void;
}

/**
 * The body of the calendar filters modal: three dimensions that narrow which
 * per-campaign chips the grid shows. Campaigns and Masters are dropdown
 * multi-selects (`MultiSelectFilter`); Availability is a row of viability-tinted
 * toggle chips (Sí / Sí (Online) / Tal vez / No / Ocupado → tiers S / O / T / N / B). All selected in a
 * dimension means it is off; the three combine with AND upstream in
 * `CalendarGrid`. A separate checkbox-style toggle shows or hides other
 * campaigns' sessions, independent of the three. A "Clear filters" action
 * resets everything.
 *
 * @param {CalendarFiltersProps} props
 * @returns {JSX.Element}
 */
export default function CalendarFilters({
  campaigns,
  masters,
  activeCampaignIds,
  activeMasterIds,
  activeViabilities,
  showForeignSessions,
  onChangeCampaigns,
  onChangeMasters,
  onToggleViability,
  onToggleForeignSessions,
  onClear,
}: CalendarFiltersProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3">
      <MultiSelectFilter
        title={t("calendar.filter.campaigns")}
        options={campaigns.map((campaign) => ({
          id: campaign.id,
          chip: campaign.tag,
          label: campaign.name,
          colorSlot: campaign.colorSlot,
        }))}
        selectedIds={activeCampaignIds}
        onChange={onChangeCampaigns}
      />

      <MultiSelectFilter
        title={t("calendar.filter.masters")}
        options={masters.map((master) => ({
          id: master.userId,
          chip: master.name,
          label: master.name,
        }))}
        selectedIds={activeMasterIds}
        onChange={onChangeMasters}
      />

      <div>
        <span className="mb-1 block font-display text-ui font-semibold text-ink">
          {t("calendar.filter.availability")}
        </span>
        <div
          role="group"
          aria-label={t("calendar.filter.availability")}
          className="grid grid-cols-2 gap-2 sm:grid-cols-3"
        >
          {ALL_VIABILITIES.map((viability) => {
            const isActive = activeViabilities.has(viability);
            return (
              <button
                key={viability}
                type="button"
                onClick={() => onToggleViability(viability)}
                aria-pressed={isActive}
                className={`btn ${VIABILITY_CHIP_CLASS[viability]} min-h-[44px] gap-1.5 px-4 text-ui font-semibold ${
                  isActive ? "" : "border-dashed opacity-60 hover:opacity-100"
                }`}
              >
                <StatusIcon kind={viability} className="h-4 w-4" />
                {t(`calendar.viability.${viability}`)}
                {isActive ? <Icon name="check" /> : null}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleForeignSessions}
        aria-pressed={showForeignSessions}
        className="btn btn-secondary min-h-[44px] w-full justify-start gap-2 px-4 text-ui font-semibold"
      >
        <span
          aria-hidden="true"
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[var(--radius-cell)] border text-label leading-none ${
            showForeignSessions
              ? "border-brand bg-brand text-bg-elevated"
              : "border-border"
          }`}
        >
          {showForeignSessions ? <Icon name="check" className="h-3 w-3" /> : null}
        </span>
        {t("calendar.filter.otherSessions")}
      </button>

      <button
        type="button"
        onClick={onClear}
        className="btn btn-secondary min-h-[44px] px-4 text-ui font-semibold"
      >
        {t("calendar.filter.clear")}
      </button>
    </div>
  );
}
