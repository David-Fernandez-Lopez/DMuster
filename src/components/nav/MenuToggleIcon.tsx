import { RUNES } from "@/lib/runes";
import { RUNE_CYCLE, STEP_SECONDS } from "@/lib/brandMark";

/**
 * The ☰ button's glyph (RW-14). Closed it is a three-bar hamburger; opened, the bars converge and fade, the brand hexagon comes in and
 * turns once every 6 s, and in its centre an incised rune changes every 60° of the turn (dagaz → fehu → raidho → kenaz → gebo → ingwaz,
 * in a loop). The rune stays upright. The turn and the cycle start together with the same `open` class and last the same 6 s
 * (`spin-hex` and `rune-cycle` in `globals.css`). With reduced motion nothing turns and dagaz stays.
 *
 * @param {object} props - Component props.
 * @param {boolean} props.open - Whether the menu is currently open.
 * @param {string} [props.className] - Sizing/color classes for the SVG.
 * @returns {JSX.Element} The animated hamburger/hexagon glyph.
 */
export default function MenuToggleIcon({
  open,
  className = "h-6 w-6",
}: {
  open: boolean;
  className?: string;
}) {
  const barBase = "origin-center [transform-box:fill-box] transition-all duration-300 ease-in-out";

  return (
    <svg viewBox="0 0 24 24" className={`overflow-visible ${className}`} aria-hidden="true">
      {/* Hamburger bars: converge to the center and fade out when open. */}
      <g fill="currentColor">
        <rect
          x="3"
          y="6"
          width="18"
          height="2"
          rx="1"
          className={`${barBase} ${open ? "translate-y-[5px] rotate-[120deg] opacity-0" : ""}`}
        />
        <rect x="3" y="11" width="18" height="2" rx="1" className={`${barBase} ${open ? "rotate-[60deg] opacity-0" : ""}`} />
        <rect
          x="3"
          y="16"
          width="18"
          height="2"
          rx="1"
          className={`${barBase} ${open ? "-translate-y-[5px] -rotate-[120deg] opacity-0" : ""}`}
        />
      </g>

      {/* Brand hexagon: scales in when open; the path itself turns on its center, once per 6 s. */}
      <g
        className={`origin-center [transform-box:fill-box] text-wood-ink transition-all duration-300 ease-in-out ${
          open ? "scale-100 opacity-100" : "scale-[0.6] opacity-0"
        }`}
      >
        <path
          d="M12 2 21 7v10l-9 5-9-5V7z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
          className={`origin-center [transform-box:fill-box] ${open ? "motion-safe:animate-[spin-hex_6s_linear_infinite]" : ""}`}
        />

        {/* The runes (viewBox 10 × 16) scaled to the hexagon's centre; only one is lit at a time. */}
        <g transform="translate(9 7.2) scale(0.6)">
          {RUNE_CYCLE.map((name, index) => (
            <path
              key={name}
              d={RUNES[name]}
              className={`rune-step ${open ? "is-cycling" : ""} ${index === 0 ? "is-first" : ""}`}
              style={{ animationDelay: `${index * STEP_SECONDS}s` }}
            />
          ))}
        </g>
      </g>
    </svg>
  );
}
