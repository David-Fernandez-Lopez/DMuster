import styles from "./cronica.module.css";

interface CronicaFrameProps {
  /** 1-based position of the screen shown. */
  pos: number;
  /** Number of screens of this chronicle. */
  total: number;
  /** "Crónica 2026", translated. */
  title: string;
  /** "· 3 de 13", translated. */
  positionLabel: string;
  /** Accessible name of the progress bar. */
  progressLabel: string;
  /** Right end of the header (the viewer's close button, CR-07). */
  headerAction?: React.ReactNode;
  /** Bottom row (viewer controls or the image footer, CR-07/CR-08). */
  footer?: React.ReactNode;
  /** The page (`CronicaPage`). */
  children: React.ReactNode;
}

/**
 * The 405 × 720 canvas of a chronicle screen: the starry forest frame, the
 * progress bar (done and current in leaf, pending in track), the header with
 * the hexagon, title and position, the page, and a footer row.
 *
 * @param {CronicaFrameProps} props
 * @returns {JSX.Element}
 */
export default function CronicaFrame({
  pos,
  total,
  title,
  positionLabel,
  progressLabel,
  headerAction,
  footer,
  children,
}: CronicaFrameProps) {
  return (
    <div className={`${styles.w3} ${styles.sky}`}>
      <div
        className={styles.progress}
        role="progressbar"
        aria-label={progressLabel}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={pos}
      >
        {Array.from({ length: total }, (_, k) => (
          <span key={k} className={`${styles.segment} ${k + 1 <= pos ? styles.segmentDone : ""}`} />
        ))}
      </div>
      <div className={styles.header}>
        <svg width="18" height="18" viewBox="0 0 26 26" aria-hidden="true">
          <polygon points="13,1 24,7 24,19 13,25 2,19 2,7" style={{ fill: "var(--leaf)" }} />
        </svg>
        <span className={styles.headerTitle}>{title}</span>
        <span className={styles.headerPos}>{positionLabel}</span>
        {headerAction ? <span className={styles.headerAction}>{headerAction}</span> : null}
      </div>
      {children}
      <div className={styles.footer}>{footer}</div>
    </div>
  );
}
