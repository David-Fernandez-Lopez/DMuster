"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useReturnFocusTo } from "@/lib/useReturnFocus";
import Button from "./Button";
import WoodHeader from "./WoodHeader";

interface PanelProps {
  /** The panel's name, in the wood header (a date, "Filtros", "Anotar tirada"). */
  title: string;
  /** One line under the title. */
  subtitle?: string;
  /** Called on any close path: Escape, a click outside, the close button. */
  onClose: () => void;
  children: ReactNode;
}

/**
 * The one panel of the app (RW-12): the day, the filters, logging a roll, a character. A bottom sheet on a phone,
 * centred under the bar from `md` up, with a wood header and a body that scrolls.
 *
 * Deliberately **not** a native `showModal()` dialog (that is `ConfirmDialog`'s job): it is a `fixed` overlay at
 * `z-[5]`, below the navigation bar's `z-10`, so the bar stays visible and usable while the rest is dimmed
 * (`aria-modal="false"`). Escape and a click outside call `onClose`; focus moves into the box on open and goes back to
 * where it was on close. A `ConfirmDialog` or ⋯ menu opened inside stops its own Escape, so the panel stays open.
 * It animates in (a slide on a phone, a short fade and scale on desktop; only a fade with reduced motion).
 *
 * @param {PanelProps} props
 * @returns {JSX.Element}
 */
export default function Panel({ title, subtitle, onClose, children }: PanelProps) {
  const { t } = useTranslation();
  const boxRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // Focus is kept apart from the Escape listener: the parent passes an inline `onClose` and re-renders as the
  // person acts inside the panel, and focus must not follow that callback.
  useReturnFocusTo(boxRef);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="dm-panel-overlay fixed inset-0 z-[5] flex items-end bg-black/40 md:items-start md:justify-center md:p-4 md:pt-20"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="dm-panel-box relative flex max-h-[calc(100dvh-5rem)] w-full flex-col overflow-hidden rounded-t-[var(--radius-card)] border border-border bg-bg-elevated text-ink outline-none md:max-h-[calc(100dvh-6.5rem)] md:w-[min(92vw,420px)] md:rounded-[var(--radius-card)]"
      >
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-2 z-[1] h-1 w-10 -translate-x-1/2 rounded-full bg-wood-ink/40 md:hidden"
        />
        <WoodHeader
          title={title}
          titleId={titleId}
          subtitle={subtitle}
          className="shrink-0 rounded-none"
          actions={
            // A perch of the fairy (FA-03): she sits on the wood left of the ✕ while the panel is open; `.dm-fairy-seat`
            // makes room for her only when she is on the page (globals.css).
            <span className="dm-fairy-seat flex shrink-0" data-fairy-perch="panel" data-fairy-perch-side="start">
              <Button variant="icon" icon="x" label={t("common.close")} onClick={onClose} className="shrink-0" />
            </span>
          }
        />
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
