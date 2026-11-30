import type { ArchetypeScreen as ArchetypeScreenData } from "@/lib/cronica";

import ArchetypeEmblem from "../ArchetypeEmblem";
import { Lab } from "../CronicaText";
import styles from "../cronica.module.css";

/**
 * "Tu título del año" (`10`): the emblem (156 px), the title sized by its
 * length, "por méritos propios", why, and "Y también un poco" with the two
 * secondary archetypes (34 px emblem and name). Shape and name carry the
 * meaning; colour never does it alone.
 *
 * @param {{ screen: ArchetypeScreenData }} props - From `archetypeScreen`.
 * @returns {JSX.Element}
 */
export default function ArchetypeScreen({ screen }: { screen: ArchetypeScreenData }) {
  return (
    <>
      <div className={styles.ink}>
        <ArchetypeEmblem kind={screen.kind} size={156} label={screen.emblemLabel} />
      </div>
      <h2 className={`${styles.word} ${styles.in2}`} style={{ fontSize: screen.size }}>
        {screen.title}
      </h2>
      <div className={`${styles.cap} ${styles.byMerit} ${styles.in2}`}>{screen.byMerit}</div>
      <p className={`${styles.phrase} ${styles.in3}`}>{screen.why}</p>
      {screen.alt.length > 0 ? (
        <div className={`${styles.alts} ${styles.in3}`}>
          <Lab>{screen.alsoABit}</Lab>
          <div className={styles.altRow}>
            {screen.alt.map((alt) => (
              <div key={alt.kind} className={styles.row} style={{ gap: 8 }}>
                <ArchetypeEmblem kind={alt.kind} size={34} label={alt.emblemLabel} />
                <span className={styles.altName}>{alt.title}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
