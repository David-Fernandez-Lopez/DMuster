"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import DiceEventFilters from "@/components/dice/DiceEventFilters";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import Panel from "@/components/ui/Panel";
import type { DiceEventCampaignContext } from "@/lib/diceEventService";

interface RollFiltersProps {
  campaigns: DiceEventCampaignContext[];
  scopedCampaignId?: string;
  /** The active filters, already worded, as removable chips. */
  chips: { key: string; label: string }[];
}

/**
 * The log's filters (RW-18): the selects in line from `md`; on a phone a «Filtros (n)» button that opens them in a panel.
 * Each active filter is also a chip that removes it.
 *
 * @param {RollFiltersProps} props
 * @returns {JSX.Element}
 */
export default function RollFilters({ campaigns, scopedCampaignId, chips }: RollFiltersProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);

  /** Removes one filter and goes back to the first page. */
  function remove(key: string) {
    const next = new URLSearchParams(params.toString());
    next.delete(key);
    if (key === "campaignId") next.delete("arcId");
    next.delete("page");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end md:hidden">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          {chips.length > 0 ? t("diceEvents.filters.buttonCount", { total: chips.length }) : t("diceEvents.filters.title")}
        </Button>
      </div>
      <div className="hidden md:block">
        <DiceEventFilters campaigns={campaigns} scopedCampaignId={scopedCampaignId} />
      </div>
      {chips.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                onClick={() => remove(chip.key)}
                aria-label={t("diceEvents.filters.remove", { label: chip.label })}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-brand bg-brand-soft px-3 text-help font-bold text-ink"
              >
                {chip.label}
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {open ? (
        <Panel title={t("diceEvents.filters.title")} onClose={() => setOpen(false)}>
          <DiceEventFilters campaigns={campaigns} scopedCampaignId={scopedCampaignId} />
        </Panel>
      ) : null}
    </div>
  );
}
