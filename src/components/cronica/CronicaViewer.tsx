"use client";

import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import CronicaFrame from "./CronicaFrame";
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
 * localStorage (P5). Sharing arrives with CR-08.
 *
 * @param {CronicaViewerProps} props
 * @returns {JSX.Element}
 */
export default function CronicaViewer({ cards, pages, year, initialPos, storageKey }: CronicaViewerProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const total = cards.length;
  const clamp = useCallback((n: number) => Math.min(Math.max(n, 1), total), [total]);
  // Client-only component (see CronicaViewerClient): window and localStorage exist here.
  // Without ?p=, resume the last screen seen (P5).
  const [pos, setPos] = useState(() => clamp(initialPos ?? (Number(window.localStorage.getItem(storageKey)) || 1)));
  const [scale, setScale] = useState(fitScale);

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
      if (event.key === "ArrowRight") forward();
      else if (event.key === "ArrowLeft") back();
      else if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [forward, back, close]);

  const card = cards[pos - 1];
  const isLast = pos === total;

  return (
    <div className={styles.stage}>
      <div style={{ width: CANVAS_W * scale, height: CANVAS_H * scale }}>
        <div className={styles.canvas} style={{ transform: `scale(${scale})` }} data-testid="cronica-viewer" data-card={card}>
          <CronicaFrame
            pos={pos}
            total={total}
            title={t("cronica.frame.title", { year })}
            positionLabel={t("cronica.frame.position", { pos, total })}
            progressLabel={t("cronica.frame.progress")}
            headerAction={
              <button type="button" className={styles.vb} aria-label={t("cronica.viewer.close")} onClick={close}>
                <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
                  <path d="M3 3l10 10M13 3L3 13" style={{ stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" }} />
                </svg>
              </button>
            }
            footer={
              <>
                <span />
                <button type="button" className={styles.nextLink} onClick={isLast ? close : forward}>
                  {isLast ? t("cronica.viewer.closeLabel") : `${t("cronica.viewer.nextLabel")} →`}
                </button>
              </>
            }
          >
            <Fragment key={card}>{pages[card]}</Fragment>
          </CronicaFrame>
          <button type="button" className={styles.tap} style={{ left: 0, width: "30%" }} aria-label={t("cronica.viewer.prev")} onClick={back} />
          <button type="button" className={styles.tap} style={{ right: 0, width: "70%" }} aria-label={t("cronica.viewer.next")} onClick={forward} />
        </div>
      </div>
    </div>
  );
}
