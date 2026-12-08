"use client";

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";

interface CampaignSectionProps {
  /** Section heading, already translated by the server component. */
  title: string;
  /** Number of campaigns in the group, shown next to the title. */
  count: number;
  /** The archived group: starts folded and can be folded again. */
  foldable?: boolean;
  /** The campaign cards, as `<li>`s. */
  children: React.ReactNode;
}

/**
 * One group of «Mis campañas» (RW-24): a heading with its count over a grid of cards, one to three columns. The archived
 * group starts as a dashed «Archivadas (n)» row and, once opened, gets a rule and a «Plegar» button.
 *
 * @param {CampaignSectionProps} props
 * @returns {JSX.Element}
 */
export default function CampaignSection({ title, count, foldable = false, children }: CampaignSectionProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(!foldable);
  const contentId = useId();

  return (
    <section>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          className="flex min-h-[56px] w-full items-center justify-between gap-2 rounded-[var(--radius-card)] border border-dashed border-border px-4 text-ui font-semibold text-ground-ink hover:border-brand"
        >
          {title} ({count})
          <Icon name="chevron-down" className="h-5 w-5" />
        </button>
      ) : (
        <>
          <div className="flex min-h-[44px] items-center gap-3">
            <h2 className="font-display text-section font-semibold text-ground-ink">
              {title} <span className="text-ui font-semibold">{count}</span>
            </h2>
            {foldable ? (
              <>
                <span aria-hidden="true" className="flex-1 border-t-[1px] border-border" />
                <Button variant="secondary" onClick={() => setOpen(false)} aria-expanded aria-controls={contentId}>
                  {t("campaigns.groups.fold")}
                </Button>
              </>
            ) : null}
          </div>
          <ul id={contentId} className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {children}
          </ul>
        </>
      )}
    </section>
  );
}
