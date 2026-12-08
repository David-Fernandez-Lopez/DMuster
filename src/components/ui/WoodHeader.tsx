import type { ReactNode } from "react";

import Rune from "./Rune";
import type { RuneName } from "@/lib/runes";
import Wood from "./Wood";

interface WoodHeaderProps {
  /** The name: a campaign, a person, a date. Cinzel, carved into the wood. */
  title: string;
  /** One line under the title, in the wood's muted ink. */
  subtitle?: string;
  /** Leading slot, e.g. a `CampaignBadge` circle. */
  avatar?: ReactNode;
  /** A decorative rune at the end (never a word). */
  rune?: RuneName;
  /** Trailing slot for an action. It must not be a button that is itself wood. */
  actions?: ReactNode;
  /** The heading element for the title; `h1` on a screen, `h2` in a modal or panel. */
  as?: "h1" | "h2" | "h3";
  /** An id for the heading, so a dialog or panel can point `aria-labelledby` at it. */
  titleId?: string;
  /** Let a long title take two lines instead of cutting it (a campaign's own page). */
  wrap?: boolean;
  className?: string;
}

/**
 * Header of a screen, modal or panel, on wood. The title and subtitle read at 4.5:1 or more on the
 * wood in every theme and colour-blind palette (`colorVisionPalette.test.ts`).
 *
 * @param {WoodHeaderProps} props
 * @returns {JSX.Element}
 */
export default function WoodHeader({
  title,
  subtitle,
  avatar,
  rune,
  actions,
  as: Heading = "h2",
  titleId,
  wrap = false,
  className = "",
}: WoodHeaderProps) {
  return (
    <Wood className={`flex items-center gap-4 p-5 ${className}`}>
      {avatar}
      <div className="min-w-0 flex-1">
        <Heading id={titleId} className={`dm-wood-text font-display text-name text-wood-ink ${wrap ? "break-words" : "truncate"}`}>{title}</Heading>
        {subtitle ? <p className="text-help text-wood-muted [overflow-wrap:anywhere]">{subtitle}</p> : null}
      </div>
      {rune ? <Rune name={rune} size={28} /> : null}
      {actions}
    </Wood>
  );
}
