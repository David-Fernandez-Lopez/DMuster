"use client";

import { useRef } from "react";

import { BubbleTail, useBubblePlacement } from "./useBubblePlacement";

interface FairyQuipProps {
  /** The remark, already translated. */
  text: string;
  /** Changes with every remark, so a new one is placed afresh. */
  id: string;
  /** Nat's box on the screen, to point at. */
  anchor: () => DOMRect | null;
  /** On its way out: it fades. */
  leaving: boolean;
}

/**
 * One of Nat's remarks (FA-03): a small speech bubble with what she says about an action just done, beside her for a few
 * seconds. Flavour only, so it is `aria-hidden` (the app itself says what happened, in a toast or on the screen) and lets
 * the pointer through; it is in the top layer (`popover="manual"`) so it shows over a panel's overlay and the bar.
 *
 * @param {FairyQuipProps} props
 * @returns {JSX.Element}
 */
export default function FairyQuip({ text, id, anchor, leaving }: FairyQuipProps) {
  const ref = useRef<HTMLDivElement>(null);
  useBubblePlacement(ref, anchor, id);

  return (
    <div
      ref={ref}
      popover="manual"
      aria-hidden="true"
      data-leaving={leaving ? "" : undefined}
      className="dm-fairy-bubble dm-fairy-quip pointer-events-none fixed m-0 w-max max-w-[min(16rem,calc(100vw-16px))] overflow-visible rounded-[var(--radius-card)] border border-border bg-bg-elevated px-3 py-2 text-help text-ink shadow-lg"
    >
      {text}
      <BubbleTail />
    </div>
  );
}
