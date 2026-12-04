import Icon, { type IconName } from "@/components/ui/Icon";
import type { Viability } from "@/lib/viability";

/** What a status icon can show: a viability tier, or "NONE" for an unanswered day. */
export type StatusKind = Viability | "NONE";

const NAME: Record<StatusKind, IconName> = {
  S: "status-s",
  O: "status-o",
  T: "status-t",
  N: "status-n",
  B: "status-b",
  NONE: "status-none",
};

/** Text colour class per viability tier (the icon takes `currentColor`). */
export const STATUS_TEXT_CLASS: Record<Viability, string> = {
  S: "text-s",
  O: "text-o",
  N: "text-n",
  T: "text-t",
  B: "text-b",
};

interface StatusIconProps {
  /** The status to draw. */
  kind: StatusKind;
  /** Size and colour utilities (the stroke follows `currentColor`). */
  className?: string;
  /**
   * Accessible name. Omit it when the icon sits next to text that already says
   * the same (it is then hidden from assistive technology).
   */
  label?: string;
}

/**
 * Small icon for a viability tier or an answer, so a state never depends on
 * its colour alone (colour-blind players, roadmap: accessibility epic). A thin
 * wrapper over `Icon`: the glyphs are the design set's, at a 1.75 stroke.
 *
 * @param {StatusIconProps} props
 * @returns {JSX.Element}
 */
export default function StatusIcon({ kind, className = "h-4 w-4", label }: StatusIconProps) {
  return <Icon name={NAME[kind]} className={className} label={label} />;
}
