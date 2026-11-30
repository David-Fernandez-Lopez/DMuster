import type { StatScreen } from "@/lib/cronica";

import { Foot, Kick, Lab, Phrase, Word } from "../CronicaText";
import IlluminatedNumber from "../IlluminatedNumber";
import styles from "../cronica.module.css";

interface FigureScreenProps {
  card: string;
  playerId: string;
  /** From `statScreen`. */
  screen: StatScreen;
}

/**
 * A figure screen (`2`, `3`, and in CR-06 `6`, `7`, `9`, `11`, `12`): optional
 * kicker, the illuminated figure, its word and phrase, then the campaign bars,
 * the group rows or a note, whichever the screen has.
 *
 * @param {FigureScreenProps} props
 * @returns {JSX.Element}
 */
export default function FigureScreen({ card, playerId, screen }: FigureScreenProps) {
  return (
    <>
      {screen.kicker ? <Kick className={styles.in}>{screen.kicker}</Kick> : null}
      <IlluminatedNumber value={screen.hero} card={card} playerId={playerId} small={screen.small} ariaLabel={screen.aria} />
      <Word className={styles.in2}>{screen.word}</Word>
      <Phrase parts={screen.phrase} className={styles.in3} />
      {screen.bars.length > 0 ? (
        <div className={`${styles.bars} ${styles.in3}`}>
          {screen.bars.map((bar) => (
            <div key={bar.tag} className={styles.bar}>
              <div className={styles.row} style={{ gap: 8 }}>
                <span className={styles.tag} style={{ background: bar.color }}>
                  {bar.tag}
                </span>
                <span className={styles.barName}>{bar.name}</span>
                <span className={styles.barCount}>{bar.n}</span>
              </div>
              <div className={styles.barTrack} role="img" aria-label={bar.aria}>
                <div className={styles.barFill} style={{ width: `${bar.pct}%`, background: bar.color }} />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {screen.rows.length > 0 ? (
        <div className={`${styles.groupRows} ${styles.in3}`}>
          {screen.rows.map((row) => (
            <div key={row.k} className={styles.groupRow}>
              <Lab>{row.k}</Lab>
              <span className={styles.groupValue}>{row.v}</span>
            </div>
          ))}
        </div>
      ) : null}
      {screen.foot ? <Foot className={styles.in3}>{screen.foot}</Foot> : null}
    </>
  );
}
