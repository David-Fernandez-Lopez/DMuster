import type { ArchetypeKey } from "@/lib/cronica";

/** Order of the archetypes, which seeds each emblem's texture (as the prototype). */
const ORDER: ArchetypeKey[] = ["fiel", "previsor", "comodin", "trotamundos", "bendecido", "cronista", "conectado"];
const STAINS = ["h1", "h2", "h3", "b1", "b5", "h2", "h3"];
const CRACKS = ["g1", "g2"];

/** Stroke of the glyphs: the prototype's embossed brown line. */
const BOLD = { fill: "var(--brand)" } as const;

/**
 * The glyph that tells the archetype apart by its shape (never by colour):
 * lantern, hourglass, card with a star, compass rose, radiant d20, quill, signal tower.
 *
 * @param {{ kind: ArchetypeKey }} props
 * @returns {JSX.Element}
 */
function Glyph({ kind }: { kind: ArchetypeKey }) {
  switch (kind) {
    case "fiel":
      return (
        <>
          <path d="M41 27h14M43 27v-3a5 5 0 0 1 10 0v3" />
          <rect x="36" y="30" width="24" height="32" rx="4" />
          <path d="M36 62h24l-3 7H39z" />
          <path d="M48 56c-4.5-3-4.5-8.5 0-14 4.5 5.5 4.5 11 0 14z" style={BOLD} />
        </>
      );
    case "previsor":
      return (
        <>
          <path d="M33 24h30M33 72h30" />
          <path d="M37 24c0 15 22 13 22 24s-22 9-22 24M59 24c0 15-22 13-22 24s22 9 22 24" />
          <path d="M41 67h14l-7-7z" style={BOLD} />
          <path d="M44 33h8" style={{ strokeWidth: 2 }} />
        </>
      );
    case "comodin":
      return (
        <>
          <rect x="34" y="23" width="28" height="46" rx="4" transform="rotate(-10 48 46)" />
          <path d="M48 36l3.2 6.6 7.2 1-5.2 5 1.3 7.2L48 52.4l-6.5 3.4 1.3-7.2-5.2-5 7.2-1z" style={{ ...BOLD, strokeWidth: 1.5 }} />
          <path d="M38 28l2 3M58 64l-2-3" style={{ strokeWidth: 2 }} />
        </>
      );
    case "trotamundos":
      return (
        <>
          <circle cx="48" cy="48" r="21" />
          <path d="M48 22 L53 43 L74 48 L53 53 L48 74 L43 53 L22 48 L43 43Z" style={{ strokeWidth: 2 }} />
          <path d="M48 22 L53 43 L48 48 L43 43Z M48 74 L43 53 L48 48 L53 53Z" style={{ ...BOLD, strokeWidth: 1.5 }} />
        </>
      );
    case "bendecido":
      return (
        <>
          <path d="M48 25 L68 36.5 L68 59.5 L48 71 L28 59.5 L28 36.5Z" />
          <path d="M48 33 L61 56 L35 56Z" style={{ strokeWidth: 2 }} />
          <path d="M48 25 L48 33 M68 36.5 L61 56 M28 36.5 L35 56 M48 71 L35 56 M48 71 L61 56 M68 59.5 L61 56 M28 59.5 L35 56" style={{ strokeWidth: 1.4 }} />
          <path d="M48 13v5M74 22l-3.5 3.5M22 22l3.5 3.5M80 48h-5M16 48h5" style={{ strokeWidth: 2 }} />
        </>
      );
    case "cronista":
      return (
        <>
          <path d="M66 22c-15 2-27 15-30 35l-3 11 8-7c16-4 25-19 25-39z" />
          <path d="M36 62 L56 36" style={{ strokeWidth: 1.8 }} />
          <path d="M28 74h26" style={{ strokeWidth: 2 }} />
          <path d="M46 46l6 1M42 53l6 1" style={{ strokeWidth: 1.5 }} />
        </>
      );
    case "conectado":
      return (
        <>
          <path d="M42 74 L45 46 H51 L54 74Z" />
          <path d="M40 74h16" />
          <circle cx="48" cy="40" r="3" style={BOLD} />
          <path d="M39 31a13 13 0 0 1 18 0M33 25a21 21 0 0 1 30 0" style={{ strokeWidth: 2.2 }} />
        </>
      );
  }
}

interface ArchetypeEmblemProps {
  kind: ArchetypeKey;
  /** Side in px (156 on its screen, 62 in the summary, 34 for the secondary ones). */
  size: number;
  /** What the emblem depicts ("Emblema: farol encendido"), translated. */
  label: string;
}

/**
 * The archetype's emblem (port of prototype/Wrap Emblem.dc.html): a parchment
 * medallion with its own damp texture clipped to the circle, rings, diamonds
 * and the archetype's embossed glyph. Meaning travels in the shape and the
 * accessible label, never in colour alone. Its ids are prefixed by kind and
 * size so several emblems can share a page.
 *
 * @param {ArchetypeEmblemProps} props
 * @returns {JSX.Element}
 */
export default function ArchetypeEmblem({ kind, size, label }: ArchetypeEmblemProps) {
  const i = Math.max(0, ORDER.indexOf(kind));
  const id = `cr-em-${kind}-${size}`;
  return (
    <div style={{ width: size, height: size, flex: "none", ["--brand-soft" as string]: "#e9dece" }}>
      <svg viewBox="0 0 96 96" width="100%" height="100%" role="img" aria-label={label} style={{ display: "block", overflow: "visible" }}>
        <defs>
          <clipPath id={`${id}-clip`}>
            <circle cx="48" cy="48" r="45" />
          </clipPath>
          <radialGradient id={`${id}-shade`} cx="50%" cy="42%" r="58%">
            <stop offset="55%" stopColor="#7a4a2e" stopOpacity="0" />
            <stop offset="100%" stopColor="#5a321c" stopOpacity=".32" />
          </radialGradient>
          <radialGradient id={`${id}-light`} cx="38%" cy="30%" r="45%">
            <stop offset="0%" stopColor="#fffaf0" stopOpacity=".55" />
            <stop offset="100%" stopColor="#fffaf0" stopOpacity="0" />
          </radialGradient>
          <filter id={`${id}-emboss`} x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="0.9" stdDeviation="0" floodColor="#fff8ea" floodOpacity=".85" />
            <feDropShadow dx="0" dy="-0.5" stdDeviation="0.2" floodColor="#3a2010" floodOpacity=".35" />
          </filter>
        </defs>
        <circle cx="48" cy="48" r="45" style={{ fill: "var(--brand-soft)" }} />
        <g clipPath={`url(#${id}-clip)`}>
          <image
            href={`/cronica/manchas/${STAINS[i]}.png`}
            x="-12"
            y="-12"
            width="120"
            height="120"
            transform={`rotate(${(i * 97 + 23) % 360} 48 48)`}
            preserveAspectRatio="xMidYMid slice"
            style={{ opacity: 0.9 }}
          />
          <image
            href={`/cronica/manchas/${CRACKS[i % 2]}.png`}
            x="-8"
            y="-8"
            width="112"
            height="112"
            transform={`rotate(${(i * 151 + 71) % 360} 48 48)`}
            preserveAspectRatio="xMidYMid slice"
            style={{ opacity: 0.55 }}
          />
          <circle cx="48" cy="48" r="45" style={{ fill: `url(#${id}-light)` }} />
          <circle cx="48" cy="48" r="45" style={{ fill: `url(#${id}-shade)` }} />
        </g>
        <circle cx="48" cy="48" r="45" style={{ fill: "none", stroke: "var(--brand)", strokeWidth: 1.5 }} />
        <circle cx="48" cy="48" r="42.6" style={{ fill: "none", stroke: "var(--brand)", strokeWidth: 0.5, opacity: 0.6 }} />
        <circle cx="48" cy="48" r="39" style={{ fill: "none", stroke: "var(--brand)", strokeWidth: 0.8, strokeDasharray: "1.5 3" }} />
        <path
          d="M48 1.5 L50.5 6 L48 10.5 L45.5 6Z M48 85.5 L50.5 90 L48 94.5 L45.5 90Z M1.5 48 L6 45.5 L10.5 48 L6 50.5Z M85.5 48 L90 45.5 L94.5 48 L90 50.5Z"
          style={{ fill: "var(--brand)" }}
        />
        <g
          filter={`url(#${id}-emboss)`}
          style={{ fill: "none", stroke: "var(--brand)", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" }}
        >
          <Glyph kind={kind} />
        </g>
      </svg>
    </div>
  );
}
