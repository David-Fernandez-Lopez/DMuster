"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import Icon from "./Icon";

interface InfoTipProps {
  /** What the tip is about, for the button's name ("Más información: mostrar tiradas del máster"). */
  label?: string;
  children: ReactNode;
}

/**
 * A small ⓘ button that opens a short explanation (RW-13), in the top layer through the Popover API like `Menu`: Escape and a
 * click outside close it, and a second press on the button folds it. The hit area is 44 px.
 *
 * @param {InfoTipProps} props
 * @returns {JSX.Element}
 */
export default function InfoTip({ label, children }: InfoTipProps) {
  const { t } = useTranslation();
  const id = useId();
  const bubbleRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpenOnPress = useRef(false);
  const [open, setOpen] = useState(false);

  /** Opens the bubble under the button, kept inside the window's width. */
  function show() {
    const bubble = bubbleRef.current;
    const button = buttonRef.current;
    if (!bubble || !button) {
      return;
    }
    bubble.showPopover();
    bubble.style.inset = "auto";
    const rect = button.getBoundingClientRect();
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - bubble.offsetWidth - 8);
    const below = rect.bottom + 4;
    const fits = below + bubble.offsetHeight <= window.innerHeight - 8;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${fits ? below : Math.max(8, rect.top - 4 - bubble.offsetHeight)}px`;
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label ? `${t("infoTip.label")}: ${label}` : t("infoTip.label")}
        aria-expanded={open}
        aria-controls={id}
        onPointerDown={() => {
          wasOpenOnPress.current = bubbleRef.current?.matches(":popover-open") ?? false;
        }}
        onClick={() => {
          if (wasOpenOnPress.current) {
            wasOpenOnPress.current = false;
            bubbleRef.current?.hidePopover();
            return;
          }
          show();
        }}
        className="-m-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <Icon name="info" className="h-4 w-4" />
      </button>
      <div
        ref={bubbleRef}
        id={id}
        popover="auto"
        role="note"
        onToggle={(event) => setOpen(event.currentTarget.matches(":popover-open"))}
        className="fixed m-0 w-[min(18rem,calc(100vw-1rem))] rounded-[var(--radius-card)] border border-border bg-bg-elevated p-3 text-help text-ink shadow-lg"
      >
        {children}
      </div>
    </>
  );
}
