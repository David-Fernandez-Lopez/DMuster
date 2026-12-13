"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import ButtonLink from "@/components/ui/ButtonLink";
import type { AnnouncementView } from "@/lib/fairy/announcements";

interface FairyBubbleProps {
  announcement: AnnouncementView;
  /** Where it stands among the announcements she brought (1-based) and how many they are: «1 de 4», shown when more than one. */
  position: number;
  total: number;
  /** Nat's box on the screen, to point at. */
  anchor: () => DOMRect | null;
  /** «Ver»: read, and go to its screen (the link navigates by itself). */
  onSee: () => void;
  /** «Entendido»: read. */
  onGotIt: () => void;
  /** «Ahora no» (the ✕ or Escape): again in another session. */
  onLater: () => void;
}

/** How far the bubble keeps from Nat and from the edges of the screen, in px. */
const GAP = 10;
const EDGE = 8;

/**
 * Nat's speech bubble (FA-02): one announcement, with its title, a sentence or two, «Ver» when it has a screen to go to and
 * «Entendido», and «1 de 4» beside the title when she brought more than one. A non-modal dialog in the top layer (`popover="manual"`, closed only by its own buttons or Escape), placed by
 * hand like `Menu` above Nat (below her when there is no room), held 8 px from the edges, with a small pixel-art tail that
 * points at her. It follows her as the page scrolls. Focus goes to its first action when it opens; Escape and the ✕ say
 * «Ahora no».
 *
 * @param {FairyBubbleProps} props
 * @returns {JSX.Element}
 */
export default function FairyBubble({ announcement, position, total, anchor, onSee, onGotIt, onLater }: FairyBubbleProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onLaterRef = useRef(onLater);

  useEffect(() => {
    onLaterRef.current = onLater;
  }, [onLater]);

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
    bubble.querySelector<HTMLElement>("[data-bubble-action]")?.focus();

    window.addEventListener("scroll", place, { passive: true, capture: true });
    window.addEventListener("resize", place, { passive: true });
    return () => {
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [anchor, announcement.key]);

  const texts = `fairy.news.${announcement.key}`;

  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onLaterRef.current();
        }
      }}
      className="dm-fairy-bubble fixed m-0 w-[min(18rem,calc(100vw-16px))] overflow-visible rounded-[var(--radius-card)] border border-border bg-bg-elevated px-3 pb-3 pt-1 text-ink shadow-lg"
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 pt-3">
          <h2 id={titleId} className="min-w-0 font-display text-ui font-semibold">
            {t(`${texts}.title`)}
          </h2>
          {total > 1 ? (
            <p className="shrink-0 text-label text-ink-muted">
              {t("fairy.bubble.count", { position, total })}
            </p>
          ) : null}
        </div>
        <Button variant="icon" icon="x" label={t("fairy.bubble.later")} onClick={() => onLater()} className="shrink-0" />
      </div>
      <div className="flex flex-col gap-2 text-help">
        {/* A blank line in the text starts a new paragraph. */}
        {t(`${texts}.body`)
          .split(/\n\s*\n/)
          .map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        {announcement.href ? (
          <>
            <Button variant="secondary" onClick={() => onGotIt()}>
              {t("fairy.bubble.gotIt")}
            </Button>
            <ButtonLink variant="primary" href={announcement.href} onClick={() => onSee()} data-bubble-action="">
              {t(`${texts}.cta`)}
            </ButtonLink>
          </>
        ) : (
          <Button variant="primary" onClick={() => onGotIt()} data-bubble-action="">
            {t("fairy.bubble.gotIt")}
          </Button>
        )}
      </div>
      <svg aria-hidden="true" viewBox="0 0 10 5" overflow="visible" className="dm-fairy-bubble-tail" shapeRendering="crispEdges">
        <path className="dm-fairy-bubble-tail-edge" d="M0 0h10v1H9v1H8v1H7v1H6v1H4V4H3V3H2V2H1V1H0z" />
        <path className="dm-fairy-bubble-tail-fill" d="M1 -1H9V1H8V2H7V3H6V4H4V3H3V2H2V1H1Z" />
      </svg>
    </div>
  );
}
