import { RUNES, type RuneName } from "@/lib/runes";

interface RuneProps {
  name: RuneName;
  /** Height in pixels; the width follows the 10 × 16 grid. Defaults to 24. */
  size?: number;
  /**
   * `incised` is cut into the wood (a light stroke a hair lower and the cut over it, `.dm-rune` in
   * globals.css); `plain` is a single stroke in the current colour, for the page ground.
   */
  tone?: "incised" | "plain";
  className?: string;
}

/**
 * A decorative rune of the Elder Futhark (RW-09): a shape, never writing, and **always hidden from
 * assistive technology**, so there is no `label`. Only the allowed runes can be asked for
 * (`src/lib/runes.ts`); the four with a known political use are not part of the type.
 *
 * @param {RuneProps} props
 * @returns {JSX.Element}
 */
export default function Rune({ name, size = 24, tone = "incised", className = "" }: RuneProps) {
  const path = RUNES[name];
  const stroke = { fill: "none", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;

  return (
    <svg
      viewBox="0 0 10 16"
      height={size}
      width={(size * 10) / 16}
      aria-hidden="true"
      focusable="false"
      className={`dm-rune shrink-0 ${className}`}
    >
      {tone === "incised" ? (
        <>
          <path d={path} className="lit" {...stroke} />
          <path d={path} className="cut" {...stroke} />
        </>
      ) : (
        <path d={path} stroke="currentColor" {...stroke} />
      )}
    </svg>
  );
}
