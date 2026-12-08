"use client";

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import Button from "./Button";
import Icon from "./Icon";

interface FoldedSectionProps {
  /** It sits on a card, not on the page ground, so it takes the card's ink and a smaller heading. */
  onCard?: boolean;
  /** The heading, already translated. */
  title: string;
  /** How many things are inside. */
  count: number;
  children: React.ReactNode;
}

/**
 * Something kept out of the way (archived campaigns, past holidays): a dashed «Title (n)» row that, once opened, becomes a
 * heading with a rule and a «Plegar» button. It always starts folded.
 *
 * @param {FoldedSectionProps} props
 * @returns {JSX.Element}
 */
export default function FoldedSection({ title, count, children, onCard = false }: FoldedSectionProps) {
  const ink = onCard ? "text-ink" : "text-ground-ink";
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const contentId = useId();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className={`flex min-h-[56px] w-full items-center justify-between gap-2 rounded-[var(--radius-card)] border border-dashed border-border px-4 text-ui font-semibold ${ink} hover:border-brand`}
      >
        {title} ({count})
        <Icon name="chevron-down" className="h-5 w-5" />
      </button>
    );
  }

  return (
    <section>
      <div className="flex min-h-[44px] items-center gap-3">
        <h2 className={`font-display font-semibold ${onCard ? "text-card" : "text-section"} ${ink}`}>
          {title} <span className="text-ui font-semibold">{count}</span>
        </h2>
        <span aria-hidden="true" className="flex-1 border-t-[1px] border-border" />
        <Button variant="secondary" onClick={() => setOpen(false)} aria-expanded aria-controls={contentId}>
          {t("common.fold")}
        </Button>
      </div>
      <div id={contentId} className="mt-2">
        {children}
      </div>
    </section>
  );
}
