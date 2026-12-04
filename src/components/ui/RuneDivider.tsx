import Rune from "./Rune";
import type { RuneName } from "@/lib/runes";

interface RuneDividerProps {
  /** The rune in the middle (decorative). Defaults to dagaz, the logo's rune. */
  rune?: RuneName;
  /** `ground` for the page ground (the ground's ink), `wood` for a divider on wood (its muted ink). */
  on?: "ground" | "wood";
  className?: string;
}

/**
 * A line, a rune, a line: separates sections on the page ground or inside a wood piece. Purely
 * decorative: the whole divider is `aria-hidden` and carries no text.
 *
 * @param {RuneDividerProps} props
 * @returns {JSX.Element}
 */
export default function RuneDivider({ rune = "dagaz", on = "ground", className = "" }: RuneDividerProps) {
  const ink = on === "wood" ? "text-wood-muted" : "text-ground-ink";

  return (
    <div aria-hidden="true" role="presentation" className={`flex items-center gap-3 ${ink} ${className}`}>
      <span className="h-px flex-1 bg-current opacity-30" />
      <Rune name={rune} size={20} tone={on === "wood" ? "incised" : "plain"} />
      <span className="h-px flex-1 bg-current opacity-30" />
    </div>
  );
}
