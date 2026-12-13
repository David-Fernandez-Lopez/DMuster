"use client";

import { useEffect, useRef } from "react";

import FairySprite from "./FairySprite";
import { createFairyEngine, type FairyEngine } from "./fairyEngine";

/**
 * The companion fairy (FA-01): a little pixel-art light that lives on the authenticated screens. She flies from perch to
 * perch (elements marked `data-fairy-perch`: the wordmark, the calendar frame, page headers…), sometimes follows a mouse,
 * and a press on her sends her away for a few minutes. Mounted once by the `(app)` layout when `User.fairyEnabled` is on;
 * all her behaviour is `createFairyEngine`'s. Decorative: `aria-hidden`, never focusable, and only her small body takes the
 * pointer, so she never stands between a person and the page.
 *
 * @param {{ onEngine?: (engine: FairyEngine | null) => void; firstDelayMs?: number }} props - `onEngine` hands the running
 *   engine to a caller that drives her (the development page); `firstDelayMs` overrides the delay of her first visit.
 * @returns {JSX.Element}
 */
export default function Fairy({
  onEngine,
  firstDelayMs,
}: {
  onEngine?: (engine: FairyEngine | null) => void;
  firstDelayMs?: number;
}) {
  const elementRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<FairyEngine | null>(null);
  const onEngineRef = useRef(onEngine);

  useEffect(() => {
    onEngineRef.current = onEngine;
  }, [onEngine]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const engine = createFairyEngine(element, { firstDelayMs });
    engineRef.current = engine;
    onEngineRef.current?.(engine);
    return () => {
      engine.destroy();
      engineRef.current = null;
      onEngineRef.current?.(null);
    };
  }, [firstDelayMs]);

  return (
    <div ref={elementRef} className="dm-fairy" data-fairy="" data-mode="hidden" aria-hidden="true">
      <span className="dm-fairy-body" onPointerDown={() => engineRef.current?.shoo()} />
      <FairySprite />
    </div>
  );
}
