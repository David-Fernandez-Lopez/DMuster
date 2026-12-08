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
  campaign: DiceEventCampaignContext;
  /** How many filters the selects hold, for the phone's button. */
  active: number;
  /** The retired or fallen character the log is narrowed to; no select offers it, so it is a removable chip. */
  character: string | null;
}

/**
 * The log's filters (RW-18): the selects in line from `md`; on a phone a «Filtros (n)» button that opens them in a panel.
 * A filter is cleared by choosing «Todos» in its select; only the character one, which has no select, is a removable chip.
 *
 * @param {RollFiltersProps} props
 * @returns {JSX.Element}
 */
export default function RollFilters({ campaign, active, character }: RollFiltersProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);

  /** Drops the character filter and goes back to the first page. */
  function removeCharacter() {
    const next = new URLSearchParams(params.toString());
    next.delete("characterId");
    next.delete("page");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end md:hidden">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          {active > 0 ? t("diceEvents.filters.buttonCount", { total: active }) : t("diceEvents.filters.title")}
        </Button>
      </div>
      <div className="hidden md:block">
        <DiceEventFilters campaign={campaign} />
      </div>
      {character ? (
        <button
          type="button"
          onClick={removeCharacter}
          aria-label={t("diceEvents.filters.remove", { label: character })}
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-full border border-brand bg-brand-soft px-3 text-help font-bold text-ink"
        >
          {character}
          <Icon name="x" className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {open ? (
        <Panel title={t("diceEvents.filters.title")} onClose={() => setOpen(false)}>
          <DiceEventFilters campaign={campaign} />
        </Panel>
      ) : null}
    </div>
  );
}
