import { campaignColor, campaignFill } from "@/lib/campaignColor";
import StatusIcon, { type StatusKind } from "@/components/status/StatusIcon";

interface CampaignBadgeProps {
  /** The campaign's two-letter tag. */
  tag: string;
  /** Palette slot of the campaign's colour. */
  colorSlot: number;
  /** `circle`: the 40 px avatar of a header. `pill`: a chip for text, lists, legends and cells. */
  shape?: "circle" | "pill";
  /** `md` (default), `sm` (28 px circle, smaller chip) or `lg` (the 96 px preview of the campaign form; circle only). */
  size?: "sm" | "md" | "lg";
  /** A state icon after the tag (pill) or on the ring (circle's corner is not used: pills only). */
  status?: StatusKind;
  /**
   * Makes the tag a real label for assistive technology. By default the badge is decorative because the
   * campaign's name is always next to it; in a chart row the tag is the only label.
   */
  labelled?: boolean;
  /** Layout utilities only (margins, `shrink-0`). */
  className?: string;
}

const CIRCLE_SIZE = { md: "h-10 w-10 text-help", sm: "h-7 w-7 text-label", lg: "h-24 w-24 text-title" } as const;
const PILL_SIZE = { md: "gap-1.5 px-2.5 py-0.5 text-help", sm: "gap-1 px-2 py-px text-label", lg: "gap-1.5 px-2.5 py-0.5 text-help" } as const;

/**
 * A campaign's tag in the campaign's own colour, so the same campaign looks the same everywhere (RW-13). Two shapes:
 * the **circle** (a 2 px ring in the colour over a 35 % tint, for headers and cards) and the **pill** (a chip with a dot
 * of the colour, for text, lists, filters and chart rows, optionally with a state icon). The colour never travels
 * alone: the tag is always the label.
 *
 * @param {CampaignBadgeProps} props
 * @returns {JSX.Element}
 */
export default function CampaignBadge({
  tag,
  colorSlot,
  shape = "pill",
  size = "md",
  status,
  labelled = false,
  className = "",
}: CampaignBadgeProps) {
  const a11y = labelled ? {} : { "aria-hidden": true as const };

  if (shape === "circle") {
    return (
      <span
        {...a11y}
        style={{ background: campaignFill(colorSlot), borderColor: campaignColor(colorSlot) }}
        className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 font-extrabold uppercase text-ink ${CIRCLE_SIZE[size]} ${className}`}
      >
        {tag}
      </span>
    );
  }

  return (
    <span
      {...a11y}
      className={`inline-flex shrink-0 items-center rounded-full border border-border bg-bg-elevated font-extrabold uppercase text-ink ${PILL_SIZE[size]} ${className}`}
    >
      <span
        aria-hidden="true"
        style={{ background: campaignColor(colorSlot) }}
        className="h-2 w-2 shrink-0 rounded-full"
      />
      {tag}
      {status ? <StatusIcon kind={status} className="h-3 w-3" /> : null}
    </span>
  );
}
