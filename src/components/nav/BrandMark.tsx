"use client";

import { useEffect, useRef, useState } from "react";

import { FIRST_TURN_DELAY_MS, RUNE_CYCLE, STEP_SECONDS, pauseMs } from "@/lib/brandMark";
import { RUNES } from "@/lib/runes";

/**
 * The logo of the desktop bar (RW-14), where there is no ☰ button: now and then its hexagon makes the same lap as the button's — a
 * linear 6 s turn with the six runes in the centre — stops on dagaz (the logo's rune) and rests for a random 5–10 s. The first lap
 * comes about 4 s after load. It never turns while the tab is hidden (the lap is simply put off, nothing piles up), nor with
 * reduced motion, nor where the bar is not in desktop mode (`min-width: 80rem`, the `xl` breakpoint). Decorative: the link around
 * it carries the name.
 *
 * @param {{ className?: string }} props
 * @returns {JSX.Element}
 */
export default function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  const [spinning, setSpinning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleNext = useRef<() => void>(() => {});

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const desktop = window.matchMedia("(min-width: 80rem)");

    /**
     * Arranges a lap after `ms`; if the tab is hidden or the bar is not in desktop mode by then, it waits again.
     *
     * @param {number} ms - How long to wait.
     */
    const schedule = (ms: number) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (document.visibilityState !== "visible" || !desktop.matches) {
          schedule(ms);
          return;
        }
        setSpinning(true);
      }, ms);
    };
    scheduleNext.current = () => schedule(pauseMs(Math.random()));

    schedule(FIRST_TURN_DELAY_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  /** The hexagon finished its lap: it stops on dagaz and the next lap is arranged. */
  function handleEnd() {
    setSpinning(false);
    scheduleNext.current();
  }

  return (
    <svg viewBox="0 0 24 24" className={`dm-wood-logo overflow-visible ${className}`} aria-hidden="true" data-spinning={spinning}>
      <path
        d="M12 2 21 7v10l-9 5-9-5V7z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        className={`origin-center [transform-box:fill-box] ${spinning ? "motion-safe:animate-[spin-hex_6s_linear_1]" : ""}`}
        onAnimationEnd={handleEnd}
      />
      <g transform="translate(9 7.2) scale(0.6)">
        {RUNE_CYCLE.map((name, index) => (
          <path
            key={name}
            d={RUNES[name]}
            className={`rune-step ${spinning ? "is-cycling-once" : ""} ${index === 0 ? "is-first" : ""}`}
            style={{ animationDelay: `${index * STEP_SECONDS}s` }}
          />
        ))}
      </g>
    </svg>
  );
}
