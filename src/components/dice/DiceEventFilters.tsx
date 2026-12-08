"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";

import type { DiceEventCampaignContext } from "@/lib/diceEventService";

interface DiceEventFiltersProps {
  campaign: DiceEventCampaignContext;
}

/**
 * Filter selects of a campaign's log (player, type, arc). Each change rewrites the query string and goes back to page 1, so
 * the server component re-renders with the new filters and the URL stays shareable.
 *
 * @param {DiceEventFiltersProps} props
 * @returns {JSX.Element}
 */
export default function DiceEventFilters({ campaign }: DiceEventFiltersProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const userId = params.get("userId") ?? "";
  const kind = params.get("kind") ?? "";
  const arcId = params.get("arcId") ?? "";

  /**
   * Sets (or clears, on an empty value) one filter and navigates.
   *
   * @param {string} key - Query parameter to change.
   * @param {string} value - New value; empty removes the parameter.
   */
  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    next.delete("page");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const selectClass =
    "min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ink";

  return (
    <div className="flex flex-wrap items-end gap-3" role="search" aria-label={t("diceEvents.filters.title")}>
      <label className="flex flex-col gap-1 text-ui font-medium text-ink">
        {t("diceEvents.filters.player")}
        <select value={userId} onChange={(e) => update("userId", e.target.value)} className={selectClass}>
          <option value="">{t("diceEvents.filters.all")}</option>
          {campaign.members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-ui font-medium text-ink">
        {t("diceEvents.filters.kind")}
        <select value={kind} onChange={(e) => update("kind", e.target.value)} className={selectClass}>
          <option value="">{t("diceEvents.filters.all")}</option>
          <option value="CRITICAL">{t("diceEvents.kind.CRITICAL")}</option>
          <option value="FUMBLE">{t("diceEvents.kind.FUMBLE")}</option>
        </select>
      </label>
      {campaign.arcs.length > 0 ? (
        <label className="flex flex-col gap-1 text-ui font-medium text-ink">
          {t("diceEvents.filters.arc")}
          <select value={arcId} onChange={(e) => update("arcId", e.target.value)} className={selectClass}>
            <option value="">{t("diceEvents.filters.all")}</option>
            {campaign.arcs.map((arc) => (
              <option key={arc.id} value={arc.id}>
                {arc.name
                  ? t("diceEvents.arcLabelNamed", { number: arc.number, name: arc.name })
                  : t("diceEvents.arcLabel", { number: arc.number })}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}
