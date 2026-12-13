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
 * wood in every theme and colour-blind palette (`colorVisionPalette.test.ts`). A screen's header (an `h1`) is a perch of
 * the companion fairy (FA-01, `page-header`): on the wood, left of its rune, or above its top-left corner when it has none;
 * a panel's or a section's is not.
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
  // A screen's header (its h1) is a perch of the companion fairy; a panel's or a section's is not.
  const screen = Heading === "h1";
  return (
    <Wood
      className={`flex items-center gap-4 p-5 ${className}`}
      fairyPerch={screen && !rune ? "page-header" : undefined}
      fairyPerchSide="top-left"
    >
      {avatar}
      <div className="min-w-0 flex-1">
        <Heading id={titleId} className={`dm-wood-text font-display text-name text-wood-ink ${wrap ? "break-words" : "truncate"}`}>{title}</Heading>
        {subtitle ? <p className="text-help text-wood-muted [overflow-wrap:anywhere]">{subtitle}</p> : null}
      </div>
      {rune ? (
        <span
          className="flex shrink-0"
          data-fairy-perch={screen ? "page-header" : undefined}
          data-fairy-perch-side={screen ? "start" : undefined}
        >
          <Rune name={rune} size={28} />
        </span>
      ) : null}
      {actions}
    </Wood>
  );
}
