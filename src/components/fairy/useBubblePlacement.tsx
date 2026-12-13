"use client";

import { useLayoutEffect, type RefObject } from "react";

/** How far a bubble keeps from Nat and from the edges of the screen, in px. */
const GAP = 10;
const EDGE = 8;

/**
 * Shows one of Nat's bubbles (her news, FA-02, or a remark, FA-03) in the top layer and keeps it next to her: above her,
 * below when there is no room, held 8 px from the edges, its tail (`--tail-x`, `data-side`) pointing at her. The bubble
 * is a `popover="manual"` element; this opens it, places it like `Menu` places its list, and follows scroll and resize.
 *
 * @param {RefObject<HTMLElement | null>} ref - The bubble.
 * @param {() => DOMRect | null} anchor - Nat's box now.
 * @param {string} key - Re-places the bubble when it changes (a new announcement or remark).
 */
export function useBubblePlacement(ref: RefObject<HTMLElement | null>, anchor: () => DOMRect | null, key: string): void {
  useLayoutEffect(() => {
    const bubble = ref.current;
    if (!bubble) return;

    /** Puts the bubble over (or under) Nat and its tail under her. */
    const place = () => {
      const rect = anchor();
      if (!rect) return;
      const width = bubble.offsetWidth;
      const height = bubble.offsetHeight;
      const viewportWidth = document.documentElement.clientWidth;
      const centre = rect.left + rect.width / 2;
      const left = Math.min(viewportWidth - width - EDGE, Math.max(EDGE, centre - width / 2));
      const above = rect.top - GAP - height >= EDGE;
      bubble.style.left = `${left}px`;
      bubble.style.top = `${above ? rect.top - GAP - height : rect.bottom + GAP}px`;
      bubble.dataset.side = above ? "above" : "below";
      bubble.style.setProperty("--tail-x", `${Math.min(width - 24, Math.max(24, centre - left))}px`);
    };

    if (!bubble.matches(":popover-open")) bubble.showPopover();
    // The browser's own popover style pins it with `inset: 0`; start from a clean slate and place it by hand.
    bubble.style.inset = "auto";
    place();

    window.addEventListener("scroll", place, { passive: true, capture: true });
    window.addEventListener("resize", place, { passive: true });
    return () => {
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [ref, anchor, key]);
}

/**
 * The pixel-art tail of Nat's bubbles, pointing at her (styled in globals.css).
 *
 * @returns {JSX.Element}
 */
export function BubbleTail() {
  return (
    <svg aria-hidden="true" viewBox="0 0 10 5" overflow="visible" className="dm-fairy-bubble-tail" shapeRendering="crispEdges">
      <path className="dm-fairy-bubble-tail-edge" d="M0 0h10v1H9v1H8v1H7v1H6v1H4V4H3V3H2V2H1V1H0z" />
      <path className="dm-fairy-bubble-tail-fill" d="M1 -1H9V1H8V2H7V3H6V4H4V3H3V2H2V1H1Z" />
    </svg>
  );
}
