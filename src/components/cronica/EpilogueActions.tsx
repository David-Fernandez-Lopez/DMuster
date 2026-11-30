"use client";

import { useTranslation } from "react-i18next";

import { useCronicaShare } from "./CronicaShareContext";
import styles from "./cronica.module.css";

/**
 * The epilogue's two buttons in the viewer (CR-08): "Compartir mi crónica"
 * shares the summary image (the epilogue's own for someone with no games, who
 * has no summary) and "Ver resumen" shows it, only when it exists. Hidden in
 * the exported image (there is no viewer there).
 *
 * @returns {JSX.Element | null}
 */
export default function EpilogueActions() {
  const { t } = useTranslation();
  const api = useCronicaShare();
  if (!api) return null;

  return (
    <>
      <button
        type="button"
        className={`${styles.btn} ${styles.btnPrimary}`}
        aria-busy={api.busy}
        disabled={api.busy}
        onClick={api.shareMine}
      >
        {t("cronica.share.mine")}
      </button>
      {api.hasSummary ? (
        <button
          type="button"
          className={`${styles.btn} ${styles.btnOutline}`}
          onClick={(event) => api.openSummary(event.currentTarget)}
        >
          {t("cronica.share.viewSummary")}
        </button>
      ) : null}
    </>
  );
}
