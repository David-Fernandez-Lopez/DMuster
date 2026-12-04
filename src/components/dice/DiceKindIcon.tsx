import Icon from "@/components/ui/Icon";
import type { DiceEventKind } from "@/generated/prisma/enums";

interface DiceKindIconProps {
  /** Which kind to draw. */
  kind: DiceEventKind;
  /** Size utilities (the stroke follows `currentColor`). */
  className?: string;
}

/**
 * Small decorative icon for a critical (a filled four-pointed star) or a fumble (a broken
 * bolt). Different silhouettes, so the two stay apart without relying on colour. Always sits
 * next to the kind's name, so it is hidden from assistive technology. A thin wrapper over `Icon`.
 *
 * @param {DiceKindIconProps} props
 * @returns {JSX.Element}
 */
export default function DiceKindIcon({ kind, className = "h-4 w-4" }: DiceKindIconProps) {
  return <Icon name={kind === "CRITICAL" ? "crit" : "fumble"} className={className} />;
}
