import type { ReactNode } from "react";

/** The four illustrations of an empty state (RW-13), drawn for DMuster on a 64 × 64 grid at the same 1.75 stroke as the icons. */
export type IllustrationName = "rune" | "dice" | "map" | "scroll";

const DRAWINGS: Record<IllustrationName, ReactNode> = {
  // A standing stone with a carved rune.
  rune: (
    <>
      <path d="M20 56 L16 24 Q16 9 32 7 Q48 9 48 24 L44 56 Z" />
      <path d="M32 20 V42 M32 26 L40 19 M32 34 L40 27" />
      <path d="M8 56 H56" />
    </>
  ),
  // A twenty-sided die.
  dice: (
    <>
      <path d="M32 6 L54 19 V45 L32 58 L10 45 V19 Z" />
      <path d="M32 17 L45 40 H19 Z" />
      <path d="M32 6 V17 M54 19 L45 40 M10 19 L19 40 M32 58 L19 40 M32 58 L45 40" />
    </>
  ),
  // A folded map with a route that ends in a cross.
  map: (
    <>
      <path d="M6 16 L22 10 L42 16 L58 10 V48 L42 54 L22 48 L6 54 Z" />
      <path d="M22 10 V48 M42 16 V54" />
      <path d="M12 42 Q20 30 30 36 T48 26" strokeDasharray="3 3" />
      <path d="M46 20 L52 26 M52 20 L46 26" />
    </>
  ),
  // A parchment scroll with a few lines of text.
  scroll: (
    <>
      <path d="M22 12 H50 Q56 12 56 18 V50 Q56 54 52 54 H24" />
      <path d="M22 12 Q16 12 16 18 V46 Q16 54 24 54 Q30 54 30 48 V46" />
      <path d="M22 12 Q28 12 28 18 V46" />
      <path d="M36 24 H48 M36 32 H48 M36 40 H44" />
    </>
  ),
};

/**
 * One of the four empty-state illustrations: decorative, drawn in `currentColor`, so it takes the muted ink of its card in every
 * theme and colour-blind mode.
 *
 * @param {{ name: IllustrationName; className?: string }} props
 * @returns {JSX.Element}
 */
export default function Illustration({ name, className = "h-16 w-16" }: { name: IllustrationName; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {DRAWINGS[name]}
    </svg>
  );
}
