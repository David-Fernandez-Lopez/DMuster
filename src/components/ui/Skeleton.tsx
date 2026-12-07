"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

const SHAPE = {
  line: "h-4 rounded-[var(--radius-cell)]",
  block: "h-[120px] rounded-[var(--radius-card)] border border-border",
  circle: "h-10 w-10 rounded-full",
} as const;

interface SkeletonProps {
  /** `line` for text, `block` for a card, `circle` for an avatar. */
  shape?: keyof typeof SHAPE;
  /** Sizing (`w-1/2`, `h-8`…). */
  className?: string;
}

/**
 * A placeholder with the shape of the content that is loading (RW-13). It pulses softly and not at all with reduced motion; it is
 * decorative, so group the skeletons of a screen in `SkeletonGroup`, which says «Cargando…» once.
 *
 * @param {SkeletonProps} props
 * @returns {JSX.Element}
 */
export default function Skeleton({ shape = "line", className = "" }: SkeletonProps) {
  return <span aria-hidden="true" className={`block bg-ink-muted/20 motion-safe:animate-pulse ${SHAPE[shape]} ${className}`} />;
}

/**
 * The region that announces a loading screen once (`role="status"` with a visually hidden «Cargando…»), around its skeletons.
 *
 * @param {{ children: ReactNode; className?: string }} props
 * @returns {JSX.Element}
 */
export function SkeletonGroup({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" className={className}>
      <span className="sr-only">{t("common.loading")}</span>
      {children}
    </div>
  );
}
