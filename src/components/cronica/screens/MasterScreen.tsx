import type { MasterScreen as MasterScreenData } from "@/lib/cronica";

import { Phrase, Word } from "../CronicaText";
import styles from "../cronica.module.css";

const HATCH = { fill: "url(#cr-hatch-m)", stroke: "var(--brand)", strokeWidth: 1.5, strokeLinejoin: "round" } as const;
const PANEL = { fill: "var(--paper)", stroke: "var(--brand)", strokeWidth: 1, strokeLinejoin: "round" } as const;

/**
 * "Tras la pantalla" (`4`, DMs only): the game master's screen with a d20, the
 * games run as a large figure (no capital) and the phrase naming the campaign.
 * The drawing is the prototype's inline SVG (pantalla-master-b).
 *
 * @param {{ screen: MasterScreenData }} props - From `masterScreen`.
 * @returns {JSX.Element}
 */
export default function MasterScreen({ screen }: { screen: MasterScreenData }) {
  return (
    <>
      <svg className={styles.ink} viewBox="0 0 240 140" width="300" height="175" role="img" aria-label={screen.art}>
        <defs>
          <pattern id="cr-hatch-m" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" style={{ fill: "var(--brand-soft)" }} />
            <rect width="2.4" height="6" style={{ fill: "var(--brand)" }} />
          </pattern>
          <pattern id="cr-hatch-d20" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="16" height="16" style={{ fill: "var(--brand-soft)" }} />
            <rect width="6" height="16" style={{ fill: "var(--brand)" }} />
          </pattern>
        </defs>
        <path d="M8 34 L62 22 L62 124 L8 114Z" style={HATCH} />
        <path d="M66 20 L118 16 L118 128 L66 126Z" style={HATCH} />
        <path d="M122 16 L174 20 L174 126 L122 128Z" style={HATCH} />
        <path d="M178 22 L232 34 L232 114 L178 124Z" style={HATCH} />
        <path d="M15 39 L55 30 L55 116 L15 108Z" style={PANEL} />
        <path d="M73 27 L111 24 L111 120 L73 119Z" style={PANEL} />
        <path d="M129 24 L167 27 L167 119 L129 120Z" style={PANEL} />
        <path d="M185 30 L225 39 L225 108 L185 116Z" style={PANEL} />
        <g style={{ fill: "var(--brand)" }}>
          <circle cx="35" cy="47" r="1.6" />
          <circle cx="35" cy="100" r="1.6" />
          <circle cx="205" cy="47" r="1.6" />
          <circle cx="205" cy="100" r="1.6" />
        </g>
        <svg x="83" y="33" width="74" height="77.7" viewBox="0 0 200 210" overflow="visible" aria-hidden="true">
          <path d="M100 5 L190 57 L190 153 L100 205 L10 153 L10 57Z" style={{ fill: "var(--paper)", stroke: "var(--brand)", strokeWidth: 7, strokeLinejoin: "round" }} />
          <path
            d="M100 5 L100 40 M190 57 L152 140 M10 57 L48 140 M100 205 L48 140 M100 205 L152 140 M190 153 L152 140 M10 153 L48 140 M100 40 L190 57 M100 40 L10 57"
            style={{ stroke: "var(--brand)", strokeWidth: 4, opacity: 0.75, fill: "none" }}
          />
          <path d="M100 40 L152 140 L48 140Z" style={{ fill: "url(#cr-hatch-d20)", stroke: "var(--brand)", strokeWidth: 6, strokeLinejoin: "round" }} />
        </svg>
      </svg>
      <div className={`${styles.masterCount} ${styles.in2}`} role="img" aria-label={screen.aria}>
        {screen.count}
      </div>
      <Word className={styles.in2} style={{ marginTop: -4 }}>
        {screen.word}
      </Word>
      <Phrase parts={screen.phrase} className={styles.in3} />
    </>
  );
}
