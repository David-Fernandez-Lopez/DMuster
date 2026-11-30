import type { CronicaPlayer, EpilogueScreen as EpilogueScreenData } from "@/lib/cronica";

import { Phrase, Word } from "../CronicaText";
import IlluminatedNumber from "../IlluminatedNumber";
import styles from "../cronica.module.css";
import FigureScreen from "./FigureScreen";

interface EpilogueScreenProps {
  player: CronicaPlayer;
  /** From `epilogueScreen`. */
  screen: EpilogueScreenData;
  /** The viewer's buttons ("Compartir mi crónica", "Ver resumen"), CR-07. */
  actions?: React.ReactNode;
}

/**
 * Epilogue (`12`): the Saturdays everyone could play, or, for someone with no
 * games, their initial with "Te esperamos en 2027". The viewer adds its two
 * buttons through `actions`.
 *
 * @param {EpilogueScreenProps} props
 * @returns {JSX.Element}
 */
export default function EpilogueScreen({ player, screen, actions }: EpilogueScreenProps) {
  return (
    <>
      {screen.zero ? (
        <>
          <IlluminatedNumber value={player.initial} card="12" playerId={player.id} variant="cover" />
          <Word className={styles.in2} style={{ fontSize: 36 }}>
            {screen.word}
          </Word>
          <Phrase parts={[screen.phrase, "", ""]} className={styles.in3} />
        </>
      ) : (
        <FigureScreen card="12" playerId={player.id} screen={screen.stat} />
      )}
      {actions ? <div className={`${styles.epilogueActions} ${styles.in3}`}>{actions}</div> : null}
    </>
  );
}
