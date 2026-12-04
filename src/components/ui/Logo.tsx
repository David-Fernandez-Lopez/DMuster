interface LogoProps {
  /** Size utilities (the strokes follow `currentColor`). Defaults to 24 px. */
  className?: string;
  /**
   * Where it sits. `brand` is the brand colour (on the page and on cards); `wood` is for the wood
   * pieces: sage in Bosque, the wood's cream ink in Pergamino, where the brand's brown would be lost
   * against the walnut (`.dm-wood-logo` in globals.css).
   */
  tone?: "brand" | "wood";
  /** Accessible name; leave it out when the logo sits next to the app's name. */
  label?: string;
}

/**
 * The DMuster mark: a hexagon with an incised dagaz rune in its centre, legible at 16 px. Same
 * drawing as the favicon and the app icons. Brand-coloured unless it sits on wood (`tone="wood"`).
 * Decorative unless given a `label`.
 *
 * @param {LogoProps} props
 * @returns {JSX.Element}
 */
export default function Logo({ className = "h-6 w-6", tone = "brand", label }: LogoProps) {
  return (
    <svg
      viewBox="0 0 26 26"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      className={`shrink-0 ${tone === "wood" ? "dm-wood-logo" : "text-brand"} ${className}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <polygon points="13,2 23.4,8 23.4,18 13,24 2.6,18 2.6,8" strokeWidth="2" />
      <path d="M9 9L17 17V9L9 17Z" strokeWidth="1.5" />
    </svg>
  );
}
