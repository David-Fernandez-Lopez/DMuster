import type { ButtonHTMLAttributes, ReactNode } from "react";

import DiceKindIcon from "@/components/dice/DiceKindIcon";
import type { DiceEventKind } from "@/generated/prisma/enums";

/** Gold with a solid edge for a critical; crimson, dashed and hatched for a fumble: the shape tells them apart in grey too. */
export const DICE_KIND_LOOK: Record<DiceEventKind, string> = {
  CRITICAL: "border border-crit bg-crit-soft text-crit",
  FUMBLE:
    "border border-dashed border-fumble text-fumble bg-[repeating-linear-gradient(135deg,var(--color-fumble-soft)_0_3px,transparent_3px_7px)]",
};

type DiceKindPillProps = {
  kind: DiceEventKind;
  /** The text next to the icon: a count, a skill or the kind's name. */
  children: ReactNode;
  className?: string;
} & Pick<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "aria-label">;

/**
 * A critical or a fumble (RW-18): the star or the bolt, a text, and its own shape and colour. With `onClick` it is a 44 px
 * button (give it an `aria-label` that says what pressing it does).
 *
 * @param {DiceKindPillProps} props
 * @returns {JSX.Element}
 */
export default function DiceKindPill({ kind, children, className = "", onClick, ...button }: DiceKindPillProps) {
  const classes = `inline-flex max-w-full items-center gap-1 rounded-[var(--radius-control)] px-2 text-help font-bold ${DICE_KIND_LOOK[kind]} ${className}`;
  const content = (
    <>
      <DiceKindIcon kind={kind} className="h-3.5 w-3.5 shrink-0" />
      {children}
    </>
  );

  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      {...button}
      className={`${classes} min-h-[44px] cursor-pointer hover:brightness-110 focus-visible:outline-2 focus-visible:outline-brand`}
    >
      {content}
    </button>
  ) : (
    <span className={`${classes} min-h-[28px]`}>{content}</span>
  );
}
