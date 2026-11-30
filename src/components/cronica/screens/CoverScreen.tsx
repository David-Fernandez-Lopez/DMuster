import { coverLine, nameSize, type CronicaI18n, type CronicaPlayer } from "@/lib/cronica";
import { romanYear } from "@/lib/cronica/format";

import IlluminatedNumber from "../IlluminatedNumber";
import styles from "../cronica.module.css";

/**
 * Cover (`1`): the player's initial in an illuminated capital, "LA CRÓNICA DE",
 * their name sized by its length, the year in Roman numerals and the cover line.
 *
 * @param {{ player: CronicaPlayer; i18n: CronicaI18n; year: number }} props
 * @returns {JSX.Element}
 */
export default function CoverScreen({ player, i18n, year }: { player: CronicaPlayer; i18n: CronicaI18n; year: number }) {
  return (
    <>
      <IlluminatedNumber value={player.initial} card="1" playerId={player.id} variant="cover" />
      <div className={`${styles.coverOf} ${styles.in2}`}>{i18n.t("cronica.cover.chronicleOf")}</div>
      <h1 className={`${styles.coverName} ${styles.in2}`} style={{ fontSize: nameSize(player.name) }}>
        {player.name}
      </h1>
      <div className={`${styles.coverYear} ${styles.in2}`}>{romanYear(year)}</div>
      <p className={`${styles.phrase} ${styles.in3}`} style={{ maxWidth: 280 }}>
        {coverLine(player, i18n)}
      </p>
    </>
  );
}
