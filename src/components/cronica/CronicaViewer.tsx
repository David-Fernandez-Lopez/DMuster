"use client";

import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import CronicaFrame from "./CronicaFrame";
import { CronicaShareContext, type CronicaShareApi } from "./CronicaShareContext";
import SummaryDialog from "./SummaryDialog";
import { imageUrl, useShareImage } from "./useShareImage";
import styles from "./cronica.module.css";

interface CronicaViewerProps {
  /** The player's screens in order (`screenList`). */
  cards: string[];
  /** Each screen already rendered on the server (`CronicaScreen`), by card. */
  pages: Record<string, React.ReactNode>;
  year: number;
  /** 1-based screen from `?p=`, or null to resume the last one seen. */
  initialPos: number | null;
  /** Key of the "last screen seen" memory (P5, per user and year). */
  storageKey: string;
  /** The player has a summary image (games > 0). */
  hasSummary: boolean;
  /** Sample variant of `?demo=` (development only), passed on to the images. */
  demo: string | null;
}

const CANVAS_W = 405;
const CANVAS_H = 720;
/** Below this width the canvas fills the screen (it may grow); above, it never grows past 1×. */
const PHONE_MAX_WIDTH = 640;

/**
 * Scale that fits the 405 × 720 canvas in the viewport without distortion:
 * on phones it fills the screen, on larger screens it never grows past 1×.
 *
 * @returns {number} The scale factor.
 */
function fitScale(): number {
  const ratio = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  return window.innerWidth < PHONE_MAX_WIDTH ? ratio : Math.min(1, ratio);
}

/**
 * The chronicle's stories-style viewer (CR-07). One 405 × 720 page at a time,
 * centred and scaled to fit without distortion. Invisible tap zones (30 % back,
 * 70 % forward), ← → and Escape, a close button, "Siguiente" / "Cerrar" in the
 * footer, no auto-advance. Each change remounts the page so its entrance motion
 * replays (none with reduced motion). The position lives in `?p=N` and in
 * localStorage (P5). "Compartir" shares the current screen as an image; the
 * epilogue's buttons share or show the summary (CR-08).
 *
 * @param {CronicaViewerProps} props
 * @returns {JSX.Element}
 */
export default function CronicaViewer({
  cards,
  pages,
  year,
  initialPos,
  storageKey,
  hasSummary,
  demo,
}: CronicaViewerProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const total = cards.length;
  const clamp = useCallback((n: number) => Math.min(Math.max(n, 1), total), [total]);
  // Client-only component (see CronicaViewerClient): window and localStorage exist here.
  // Without ?p=, resume the last screen seen (P5).
  const [pos, setPos] = useState(() => clamp(initialPos ?? (Number(window.localStorage.getItem(storageKey)) || 1)));
  const [scale, setScale] = useState(fitScale);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const summaryOpener = useRef<HTMLElement | null>(null);
  const { share, prefetch, busy, failed } = useShareImage({
    demo,
    title: t("cronica.share.title", { year }),
  });

  // Keep ?p= and the memory in step with the screen shown.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("p", String(pos));
    window.history.replaceState(window.history.state, "", url);
    window.localStorage.setItem(storageKey, String(pos));
  }, [pos, storageKey]);

  // Keep the canvas fitted to the viewport.
  useEffect(() => {
    const fit = () => setScale(fitScale());
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const close = useCallback(() => {
    const cameFromApp = document.referrer.startsWith(window.location.origin) && window.history.length > 1;
    if (cameFromApp) router.back();
    else router.push("/");
  }, [router]);
  const back = useCallback(() => setPos((p) => clamp(p - 1)), [clamp]);
  const forward = useCallback(() => setPos((p) => clamp(p + 1)), [clamp]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The summary dialog handles its own keys (Escape closes it, not the chronicle).
      if (summaryOpen) return;
      if (event.key === "ArrowRight") forward();
      else if (event.key === "ArrowLeft") back();
      else if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [forward, back, close, summaryOpen]);

  const card = cards[pos - 1];
  const isLast = pos === total;
  // Without a summary, "Compartir mi crónica" shares the epilogue itself (the last screen).
  const mine = hasSummary ? "resumen" : total;

  // On the epilogue, prepare the summary image so its buttons answer at once.
  useEffect(() => {
    if (isLast) prefetch(mine);
  }, [isLast, mine, prefetch]);

  const shareApi = useMemo<CronicaShareApi>(
    () => ({
      shareMine: () => void share(mine),
      busy: busy !== null,
      hasSummary,
      openSummary: (opener) => {
        summaryOpener.current = opener;
        setSummaryOpen(true);
      },
    }),
    [share, mine, busy, hasSummary],
  );
  const closeSummary = useCallback(() => {
    setSummaryOpen(false);
    summaryOpener.current?.focus();
  }, []);

  return (
    <CronicaShareContext.Provider value={shareApi}>
      <div className={styles.stage}>
        <div style={{ width: CANVAS_W * scale, height: CANVAS_H * scale }}>
          <div
            className={styles.canvas}
            style={{ transform: `scale(${scale})` }}
            data-testid="cronica-viewer"
            data-card={card}
          >
            <CronicaFrame
              pos={pos}
              total={total}
              title={t("cronica.frame.title", { year })}
              positionLabel={t("cronica.frame.position", { pos, total })}
              progressLabel={t("cronica.frame.progress")}
              headerAction={
                <button type="button" className={styles.vb} aria-label={t("cronica.viewer.close")} onClick={close}>
                  <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
                    <path
                      d="M3 3l10 10M13 3L3 13"
                      style={{
                        stroke: "currentColor",
                        strokeWidth: 1.8,
                        strokeLinecap: "round",
                      }}
                    />
                  </svg>
                </button>
              }
              footer={
                <>
                  <button
                    type="button"
                    className={`${styles.vb} ${styles.shareButton}`}
                    aria-busy={busy === pos}
                    disabled={busy !== null}
                    onClick={() => void share(pos)}
                  >
                    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <path
                        d="M8 10V2M5 5l3-3 3 3M3 9v4h10V9"
                        style={{
                          fill: "none",
                          stroke: "currentColor",
                          strokeWidth: 1.6,
                          strokeLinecap: "round",
                          strokeLinejoin: "round",
                        }}
                      />
                    </svg>
                    {t("cronica.share.share")}
                  </button>
                  <button type="button" className={styles.nextLink} onClick={isLast ? close : forward}>
                    {isLast ? t("cronica.viewer.closeLabel") : `${t("cronica.viewer.nextLabel")} →`}
                  </button>
                </>
              }
            >
              <Fragment key={card}>{pages[card]}</Fragment>
            </CronicaFrame>
            <button
              type="button"
              className={styles.tap}
              style={{ left: 0, width: "30%" }}
              aria-label={t("cronica.viewer.prev")}
              onClick={back}
            />
            <button
              type="button"
              className={styles.tap}
              style={{ right: 0, width: "70%" }}
              aria-label={t("cronica.viewer.next")}
              onClick={forward}
            />
            <span role="status" className={styles.shareStatus}>
              {busy !== null ? t("cronica.share.preparing") : failed ? t("cronica.share.failed") : ""}
            </span>
          </div>
        </div>
        {summaryOpen ? (
          <SummaryDialog
            src={imageUrl("resumen", demo)}
            year={year}
            busy={busy !== null}
            onShare={() => void share("resumen")}
            onClose={closeSummary}
          />
        ) : null}
      </div>
    </CronicaShareContext.Provider>
  );
}
