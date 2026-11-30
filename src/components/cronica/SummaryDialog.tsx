"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import styles from "./cronica.module.css";

interface SummaryDialogProps {
  /** The summary image's URL. */
  src: string;
  year: number;
  /** An image is being prepared (the share button waits). */
  busy: boolean;
  onShare: () => void;
  /** Called once the dialog has closed (Escape, "Cerrar"). */
  onClose: () => void;
}

/**
 * "Ver resumen" (CR-08): a modal dialog over the viewer with the summary
 * image, which exists only as an image, plus "Compartir" and "Cerrar".
 * Escape closes it; the viewer gives the focus back to the button that
 * opened it.
 *
 * @param {SummaryDialogProps} props
 * @returns {JSX.Element}
 */
export default function SummaryDialog({ src, year, busy, onShare, onClose }: SummaryDialogProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog ref={ref} className={styles.summaryDialog} aria-label={t("cronica.share.summaryTitle", { year })} onClose={onClose}>
      <div className={styles.summaryFrame} aria-busy={!loaded}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a generated PNG from our own API, not an optimisable asset */}
        <img
          src={src}
          alt={t("cronica.share.summaryAlt", { year })}
          width={1080}
          height={1920}
          className={styles.summaryImage}
          onLoad={() => setLoaded(true)}
        />
        {loaded ? null : <span className={styles.summaryLoading}>{t("cronica.share.preparing")}</span>}
      </div>
      <div className={styles.summaryDialogActions}>
        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} aria-busy={busy} disabled={busy} onClick={onShare}>
          {t("cronica.share.share")}
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnOutlineDark}`} onClick={() => ref.current?.close()}>
          {t("cronica.viewer.closeLabel")}
        </button>
      </div>
    </dialog>
  );
}
