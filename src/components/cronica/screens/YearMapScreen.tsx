import type { CronicaI18n, HeatCell, HeatMap } from "@/lib/cronica";

import { Lab } from "../CronicaText";
import styles from "../cronica.module.css";

/**
 * Class of a year-map cell: empty slot, no game (outlined), one game, two or
 * more (dot in the middle); a weekday holiday is round.
 *
 * @param {HeatCell} cell - The cell.
 * @returns {string} Its class names.
 */
function cellClass(cell: HeatCell): string {
  if (!cell) return styles.cell;
  const fill = cell.n >= 2 ? styles.cellMany : cell.n === 1 ? styles.cellOne : styles.cellNone;
  return `${styles.cell} ${fill} ${cell.round ? styles.cellHoliday : ""}`;
}

interface YearMapScreenProps {
  map: HeatMap;
  /** "Ene – may · aún no habías llegado", or null. */
  preJoin: string | null;
  i18n: CronicaI18n;
}

/**
 * "Tu año de un vistazo" (`5`): the record month as the word, its line, the
 * note for a mid-year arrival, the map of eligible days (one row per week,
 * slots [weekday holiday, Fri, Sat, Sun]) and its legend. The map reads as one
 * image with the whole sentence as its label.
 *
 * @param {YearMapScreenProps} props
 * @returns {JSX.Element}
 */
export default function YearMapScreen({ map, preJoin, i18n }: YearMapScreenProps) {
  const { t } = i18n;
  return (
    <>
      <p className={`${styles.word} ${styles.in}`} style={{ fontSize: 34 }}>
        {map.recordWord}
      </p>
      <p className={`${styles.phrase} ${styles.in}`} style={{ marginTop: -4 }}>
        {map.recordLine}
      </p>
      {preJoin ? <Lab>{preJoin}</Lab> : null}
      <div className={`${styles.months} ${styles.in2}`} role="img" aria-label={map.aria}>
        {map.months.map((month) => (
          <div key={month.label}>
            <div className={`${styles.row} ${styles.monthHead} ${month.record ? styles.monthRecord : ""}`}>
              <span>{month.label}</span>
              <span>{month.total}</span>
            </div>
            <div className={styles.cells}>
              {month.cells.map((cell, i) => (
                <span key={i} className={cellClass(cell)} data-cell={cell ? (cell.round ? "holiday" : cell.n >= 2 ? "many" : String(cell.n)) : "empty"} />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={`${styles.lab} ${styles.legend} ${styles.in3}`}>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.cellNone}`} />
          {t("cronica.heatMap.legendNone")}
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.cellOne}`} />
          {t("cronica.heatMap.legendOne")}
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.swatchMany}`} />
          {t("cronica.heatMap.legendMany")}
        </span>
        <span className={styles.legendItem}>
          <span className={`${styles.swatch} ${styles.cellNone} ${styles.swatchRound}`} />
          {t("cronica.heatMap.legendHoliday")}
        </span>
      </div>
    </>
  );
}
