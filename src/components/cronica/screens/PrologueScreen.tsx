import type { CronicaI18n } from "@/lib/cronica";
import { romanYear } from "@/lib/cronica/format";

import { DmMark } from "../CronicaText";
import styles from "../cronica.module.css";

/**
 * Prologue (`nac`, only in DMuster's first year): the "Anno I" seal, the thanks
 * and the chronicler's signature. The seal is the prototype's inline SVG, with
 * the capital's dust and crack textures clipped to the circle at fixed turns.
 *
 * @param {{ i18n: CronicaI18n; year: number }} props
 * @returns {JSX.Element}
 */
export default function PrologueScreen({ i18n, year }: { i18n: CronicaI18n; year: number }) {
  const { t } = i18n;
  return (
    <>
      <svg
        className={styles.ink}
        viewBox="0 0 120 120"
        width="132"
        height="132"
        role="img"
        aria-label={t("cronica.prologue.sealAria", { year })}
        style={{ flex: "none" }}
      >
        <defs>
          <clipPath id="cr-nac-clip">
            <circle cx="60" cy="60" r="56" />
          </clipPath>
          <radialGradient id="cr-nac-shade" cx="50%" cy="42%" r="58%">
            <stop offset="55%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#28140a" stopOpacity=".38" />
          </radialGradient>
          <radialGradient id="cr-nac-light" cx="36%" cy="28%" r="42%">
            <stop offset="0%" stopColor="#fff0dc" stopOpacity=".28" />
            <stop offset="100%" stopColor="#fff0dc" stopOpacity="0" />
          </radialGradient>
          <path id="cr-nac-arc" d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0" />
        </defs>
        <circle cx="60" cy="60" r="56" style={{ fill: "var(--brand)" }} />
        <g clipPath="url(#cr-nac-clip)">
          <image href="/cronica/manchas/cap-polvo.png" x="-15" y="-15" width="150" height="150" transform="rotate(121 60 60)" preserveAspectRatio="xMidYMid slice" />
          <image href="/cronica/manchas/cap-grieta.png" x="-15" y="-15" width="150" height="150" transform="rotate(204 60 60)" preserveAspectRatio="xMidYMid slice" />
        </g>
        <circle cx="60" cy="60" r="56" style={{ fill: "url(#cr-nac-light)" }} />
        <circle cx="60" cy="60" r="56" style={{ fill: "url(#cr-nac-shade)" }} />
        <circle cx="60" cy="60" r="49" style={{ fill: "none", stroke: "var(--on-brand)", strokeWidth: 0.8, opacity: 0.8 }} />
        <circle cx="60" cy="60" r="33" style={{ fill: "none", stroke: "var(--on-brand)", strokeWidth: 0.8, opacity: 0.8 }} />
        <text style={{ font: "700 8.5px var(--cinzel)", fill: "var(--on-brand)", letterSpacing: "2.2px" }}>
          <textPath href="#cr-nac-arc" startOffset="50%" textAnchor="middle">
            {t("cronica.prologue.sealRing", { roman: romanYear(year) })}
          </textPath>
        </text>
        <polygon points="60,40 77,50 77,70 60,80 43,70 43,50" style={{ fill: "var(--on-brand)" }} />
        <path d="M60 50 l2.6 7.4 7.4 2.6-7.4 2.6L60 70l-2.6-7.4-7.4-2.6 7.4-2.6z" style={{ fill: "var(--brand)" }} />
      </svg>
      <p className={`${styles.word} ${styles.in2}`} style={{ fontSize: 40 }}>
        {t("cronica.prologue.word")}
      </p>
      <p className={`${styles.phrase} ${styles.in2}`} style={{ marginTop: -6 }}>
        {t("cronica.prologue.before")}
        <DmMark style={{ color: "var(--brand)" }} />
        {t("cronica.prologue.after")}
      </p>
      <div className={`${styles.cap} ${styles.thanks} ${styles.in3}`}>{t("cronica.prologue.thanks")}</div>
      <span className={`${styles.lab} ${styles.in3}`}>
        {t("cronica.prologue.signedBy")} <DmMark className={styles.signature} />
      </span>
    </>
  );
}
