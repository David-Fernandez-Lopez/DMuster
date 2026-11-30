import { diceLines, diceScreen, type CronicaI18n, type CronicaPlayer } from "@/lib/cronica";

import { Lab, Phrase, Word } from "../CronicaText";
import IlluminatedNumber from "../IlluminatedNumber";
import styles from "../cronica.module.css";

/**
 * "Los dados" (`8`): criticals in an illuminated capital, fumbles in a dashed
 * square (told apart by shape, not only colour), the ratio as the word and the
 * star and nemesis skills, said with love.
 *
 * @param {{ player: CronicaPlayer; i18n: CronicaI18n }} props
 * @returns {JSX.Element}
 */
export default function DiceScreen({ player, i18n }: { player: CronicaPlayer; i18n: CronicaI18n }) {
  const screen = diceScreen(player, i18n);
  const lines = diceLines(player, i18n);
  return (
    <>
      <div className={`${styles.diceRow} ${styles.in}`}>
        <div className={styles.diceCol}>
          <IlluminatedNumber value={screen.crit} card="8" playerId={player.id} variant="dice" ariaLabel={lines.critAria} />
          <Lab style={{ color: "var(--brand)" }}>{lines.critLabel}</Lab>
        </div>
        <div className={styles.diceCol}>
          <div className={`${styles.fumbleBox} ${styles.ink}`} role="img" aria-label={lines.fumAria} data-kind="fumble">
            {screen.fum}
          </div>
          <Lab>{lines.fumLabel}</Lab>
        </div>
      </div>
      <Word className={styles.in2} style={{ fontSize: 26 }}>
        {screen.word}
      </Word>
      <Phrase parts={lines.phrase} className={styles.in3} />
    </>
  );
}
