"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useTranslation } from "react-i18next";

import { closeCronicaBanner } from "@/app/(app)/cronica-actions";

/**
 * The "2026" seal: a hexagon (the Crónica's mark) in the brand colour with the
 * year over it. Drawn with the app's tokens, so it follows the theme and the
 * colour-blind modes.
 *
 * @returns {JSX.Element}
 */
function Seal() {
  return (
    <svg viewBox="0 0 52 52" width="52" height="52" aria-hidden="true" className="shrink-0">
      <polygon points="26,2 47,14 47,38 26,50 5,38 5,14" style={{ fill: "var(--color-brand)" }} />
      <polygon
        points="26,7 43,16.5 43,35.5 26,45 9,35.5 9,16.5"
        style={{ fill: "none", stroke: "var(--color-on-brand)", strokeWidth: 1, opacity: 0.55 }}
      />
      <text
        x="26"
        y="31"
        textAnchor="middle"
        className="font-display"
        style={{ fill: "var(--color-on-brand)", fontSize: 12, fontWeight: 700 }}
      >
        2026
      </text>
    </svg>
  );
}

/**
 * The Crónica's entry card (CR-09) on the home and in the statistics: brand
 * border, the seal, "Tu crónica del año ya está escrita" and "Abrir mi
 * crónica". Its X hides it for good: it disappears at once and the choice is
 * saved on the account, so it stays hidden on other devices. If saving fails it
 * comes back with a notice.
 *
 * @returns {JSX.Element | null}
 */
export default function CronicaBanner() {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(false);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();

  const dismiss = () => {
    setHidden(true);
    setFailed(false);
    startTransition(async () => {
      const result = await closeCronicaBanner();
      if (result.error) {
        setHidden(false);
        setFailed(true);
      }
    });
  };

  if (hidden) return null;

  return (
    <section
      aria-label={t("cronica.entry.region")}
      className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[var(--radius-card)] border-2 border-brand bg-bg-elevated py-4 pl-4 pr-14 text-ink"
    >
      <Seal />
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-display text-card font-semibold leading-tight">{t("cronica.entry.title")}</p>
        {failed ? (
          <p role="status" className="mt-1 text-ui text-ink-muted">
            {t("cronica.entry.dismissFailed")}
          </p>
        ) : null}
      </div>
      <Link href="/cronica/2026" className="btn btn-primary min-h-[44px] px-4 text-ui font-semibold">
        {t("cronica.entry.open")}
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("cronica.entry.dismiss")}
        className="absolute right-1 top-1 inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            d="M3 3l10 10M13 3L3 13"
            style={{ fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" }}
          />
        </svg>
      </button>
    </section>
  );
}
