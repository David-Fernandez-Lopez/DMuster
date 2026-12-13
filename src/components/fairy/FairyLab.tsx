"use client";

import { useCallback, useState } from "react";

import Button from "@/components/ui/Button";
import { natSays, QUIP_EVENTS, type QuipEvent } from "@/lib/fairy/quips";

import Fairy from "./Fairy";
import FairySprite from "./FairySprite";
import type { FairyEngine } from "./fairyEngine";

/** Sample names for the remarks, so each line can be read as it will look. */
const LAB_QUIP_PARAMS: Partial<Record<QuipEvent, { name?: string; skill?: string; newName?: string }>> = {
  rollCritical: { name: "Shallan", skill: "Percepción" },
  rollFumble: { name: "Shallan", skill: "Sigilo" },
  characterCreated: { name: "Lift" },
  characterRetired: { name: "Teft", newName: "Lift" },
  characterFallen: { name: "Teft", newName: "Lift" },
};

/** The perches of the development page: one per side, so each seat can be looked at. */
const LAB_PERCHES = [
  { name: "lab-left", side: "top-left" },
  { name: "lab-middle", side: "top" },
  { name: "lab-right", side: "top-right" },
] as const;

/**
 * The fairy's workbench (FA-01, `/dev/fairy`, development only): her three poses still and her flap, large on a card and
 * on the bare ground (to judge the drawing in both themes), and a live fairy with buttons that force each behaviour and
 * three test perches. Texts are not translated: it is a tool, not a screen.
 *
 * @returns {JSX.Element}
 */
export default function FairyLab() {
  const [engine, setEngine] = useState<FairyEngine | null>(null);
  const handleEngine = useCallback((next: FairyEngine | null) => setEngine(next), []);

  return (
    <>
      <section className="flex flex-col gap-3" aria-label="Poses">
        <h2 className="font-display text-section text-ground-ink">Poses (8 px por píxel)</h2>
        <div className="flex flex-wrap items-end gap-6 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6">
          {(["up", "level", "down"] as const).map((pose) => (
            <figure key={pose} className="flex flex-col items-center gap-2">
              <FairySprite pose={pose} className="h-32 w-32" />
              <figcaption className="text-help text-ink-muted">{pose}</figcaption>
            </figure>
          ))}
          <figure className="flex flex-col items-center gap-2">
            <FairySprite className="h-32 w-32" />
            <figcaption className="text-help text-ink-muted">aleteo</figcaption>
          </figure>
        </div>
        <div className="flex flex-wrap items-end gap-6 p-6">
          {(["up", "level", "down"] as const).map((pose) => (
            <FairySprite key={pose} pose={pose} className="h-16 w-16" />
          ))}
          <span className="text-help text-ground-ink">sobre el fondo</span>
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-label="Comportamiento">
        <h2 className="font-display text-section text-ground-ink">Comportamiento</h2>
        <div className="flex flex-wrap gap-2">
          {LAB_PERCHES.map((perch) => (
            <Button key={perch.name} variant="secondary" disabled={!engine} onClick={() => engine?.flyToPerch(perch.name)}>
              Posarse en {perch.side}
            </Button>
          ))}
          <Button variant="secondary" disabled={!engine} onClick={() => engine?.follow()}>
            Seguir el cursor
          </Button>
          <Button variant="secondary" disabled={!engine} onClick={() => engine?.wander()}>
            Revolotear
          </Button>
          <Button variant="secondary" disabled={!engine} onClick={() => engine?.decide()}>
            Que decida
          </Button>
          <Button variant="secondary" disabled={!engine} onClick={() => engine?.shoo()}>
            Espantar
          </Button>
          <Button variant="secondary" disabled={!engine} onClick={() => engine?.comeBack()}>
            Que vuelva
          </Button>
        </div>
        <div className="mt-16 grid grid-cols-1 gap-16 md:grid-cols-3">
          {LAB_PERCHES.map((perch) => (
            <div
              key={perch.name}
              data-fairy-perch={perch.name}
              data-fairy-perch-side={perch.side}
              className="flex h-28 items-center justify-center rounded-[var(--radius-card)] border border-border bg-bg-elevated text-ui text-ink"
            >
              {perch.side}
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-label="Comentarios">
        <h2 className="font-display text-section text-ground-ink">Comentarios (FA-03)</h2>
        <div className="flex flex-wrap gap-2">
          {QUIP_EVENTS.map((event) => (
            <Button key={event} variant="secondary" onClick={() => natSays(event, LAB_QUIP_PARAMS[event])}>
              {event}
            </Button>
          ))}
        </div>
      </section>

      <Fairy onEngine={handleEngine} firstDelayMs={500} />
    </>
  );
}
