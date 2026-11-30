import type { Rubric } from "@/lib/cronica";

import CronicaStains from "./CronicaStains";
import styles from "./cronica.module.css";

interface CronicaPageProps {
  /** Screen id: seeds the stains. */
  card: string;
  /** From `rubricFor`. */
  rubric: Rubric;
  /** Centre of the page (illuminated number, word, phrase…). */
  children: React.ReactNode;
  /** Gap of the centre column, when a screen needs another than 14 px. */
  gap?: number;
}

const CORNER_TRANSFORMS = ["none", "scaleX(-1)", "scaleY(-1)", "scale(-1,-1)"];
const CORNER_PLACES: React.CSSProperties[] = [
  { left: 6, top: 6 },
  { right: 6, top: 6 },
  { left: 6, bottom: 6 },
  { right: 6, bottom: 6 },
];

/**
 * One parchment page of the codex: grain, fibres and texture, the four
 * filigree corners, the damp stains of this screen underneath, and the content
 * column with the rubric on top, the centre and the folio at the bottom.
 *
 * @param {CronicaPageProps} props
 * @returns {JSX.Element}
 */
export default function CronicaPage({ card, rubric, children, gap }: CronicaPageProps) {
  return (
    <div className={`${styles.page} ${styles.parch}`}>
      {CORNER_PLACES.map((place, i) => (
        <svg
          key={i}
          className={styles.corner}
          viewBox="0 0 24 24"
          aria-hidden="true"
          style={{ ...place, transform: CORNER_TRANSFORMS[i] }}
        >
          <path
            d="M2 14V6a4 4 0 0 1 4-4h8M6 9c2-3 5-3 5 0"
            style={{ fill: "none", stroke: "var(--brand)", strokeWidth: 1.1, strokeLinecap: "round" }}
          />
        </svg>
      ))}
      <CronicaStains card={card} />
      <div className={styles.pin}>
        <div className={`${styles.rub} ${styles.in}`}>
          <span className={styles.rubA}>{rubric.chap}</span>
          <span className={styles.rubB}>{rubric.chapName}</span>
        </div>
        <div className={styles.center} style={gap !== undefined ? { gap } : undefined}>
          {children}
        </div>
        <div className={styles.folio}>{rubric.folio}</div>
      </div>
    </div>
  );
}
