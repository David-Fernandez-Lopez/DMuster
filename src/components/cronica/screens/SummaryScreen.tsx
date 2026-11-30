import { archetypeTitle, nameSize, summaryCells, type CronicaI18n, type CronicaPlayer } from "@/lib/cronica";

import ArchetypeEmblem from "../ArchetypeEmblem";
import { Lab } from "../CronicaText";
import styles from "../cronica.module.css";

/**
 * The summary page (`resumen`, only in the exported image): emblem, name and
 * title, then six squares where the two highest figures are illuminated
 * (capital with its own texture turn) and the rest sit on the parchment.
 *
 * @param {{ player: CronicaPlayer; i18n: CronicaI18n }} props
 * @returns {JSX.Element}
 */
export default function SummaryScreen({ player, i18n }: { player: CronicaPlayer; i18n: CronicaI18n }) {
  const { t } = i18n;
  const title = player.arch ? archetypeTitle(player.arch, player.gender, i18n) : null;
  return (
    <>
      <div className={styles.summaryHead}>
        {player.arch ? <ArchetypeEmblem kind={player.arch} size={62} label={t(`cronica.emblem.${player.arch}`)} /> : null}
        <div style={{ textAlign: "left" }}>
          <div className={styles.summaryName} style={{ fontSize: Math.round(nameSize(player.name) * 0.72) }}>
            {player.name}
          </div>
          {title ? <div className={styles.summaryTitle}>{title}</div> : null}
        </div>
      </div>
      <div className={styles.summaryGrid}>
        {summaryCells(player, i18n).map((cell) => (
          <div
            key={cell.label}
            className={`${styles.summaryCell} ${cell.lit ? `${styles.illum} ${styles.summaryLit}` : styles.summaryPlain}`}
            style={cell.lit ? ({ "--rot": `${cell.rot}deg` } as React.CSSProperties) : undefined}
            data-lit={cell.lit}
          >
            <span className={`${styles.summaryValue} ${cell.lit ? styles.summaryValueLit : ""}`} style={{ fontSize: cell.fontSize }}>
              {cell.value}
            </span>
            <span className={`${styles.summaryLabel} ${cell.lit ? styles.summaryLabelLit : ""}`}>{cell.label}</span>
          </div>
        ))}
      </div>
      <Lab style={{ marginTop: 2 }}>{t("cronica.summary.note")}</Lab>
    </>
  );
}
