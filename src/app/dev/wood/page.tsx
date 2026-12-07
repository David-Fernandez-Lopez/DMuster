import { notFound } from "next/navigation";

import Logo from "@/components/ui/Logo";
import Rune from "@/components/ui/Rune";
import RuneDivider from "@/components/ui/RuneDivider";
import WoodBar from "@/components/ui/WoodBar";
import WoodFrame from "@/components/ui/WoodFrame";
import WoodHeader from "@/components/ui/WoodHeader";
import { RUNE_NAMES } from "@/lib/runes";
import Button from "@/components/ui/Button";

/**
 * Development-only showcase of the wood, runes and logo (RW-09), to look at the pieces in both
 * themes and the colour-blind modes and to run the checks on them. Answers 404 in production.
 *
 * @returns {JSX.Element}
 */
export default function WoodShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-list flex-col gap-8 px-4 py-8">
      <h1 className="font-display text-title text-ground-ink">Madera, runas y logo</h1>

      <section className="flex flex-col gap-3" aria-label="Barra">
        <h2 className="font-display text-section text-ground-ink">WoodBar</h2>
        <WoodBar className="flex-wrap px-5 py-3">
          <span className="flex items-center gap-2">
            <Logo tone="wood" className="h-7 w-7" />
            <span className="dm-wood-text font-display text-name text-wood-ink">DMuster</span>
          </span>
          <nav className="ml-auto flex gap-1 text-ui font-semibold">
            <a href="#" aria-current="page" className="rounded-full px-4 py-2.5">
              Calendario
            </a>
            <a href="#" className="rounded-full px-4 py-2.5 text-wood-muted">
              Próximas partidas
            </a>
          </nav>
        </WoodBar>
      </section>

      <section className="flex flex-col gap-3" aria-label="Cabecera">
        <h2 className="font-display text-section text-ground-ink">WoodHeader</h2>
        <WoodHeader
          as="h3"
          title="Tales of Verkko"
          subtitle="Stormlight · Máster: Paola · 7 jugadores"
          rune="ingwaz"
          avatar={
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-brand bg-bg-elevated text-ui font-bold text-ink">
              VK
            </span>
          }
        />
      </section>

      <section className="flex flex-col gap-3" aria-label="Marco">
        <h2 className="font-display text-section text-ground-ink">WoodFrame</h2>
        <WoodFrame
          label="Marco del calendario"
          header={<span className="dm-wood-text font-display text-name text-wood-ink">Diciembre 2026</span>}
          footer={<span>Partida confirmada · Viable · Viable con alguien online</span>}
        >
          <div className="rounded-[var(--radius-control)] border border-border bg-bg-elevated p-6 text-ui text-ink">
            The grid keeps its own surface: wood is the frame, not the cells.
          </div>
        </WoodFrame>
      </section>

      <section className="flex flex-col gap-3" aria-label="Runas">
        <h2 className="font-display text-section text-ground-ink">Rune ({RUNE_NAMES.length})</h2>
        <div className="flex flex-wrap gap-3">
          {RUNE_NAMES.map((name) => (
            <figure key={name} className="dm-wood flex flex-col items-center gap-1 px-3 py-2">
              <Rune name={name} size={32} />
              <figcaption className="text-help text-wood-muted">{name}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-label="Separadores">
        <h2 className="font-display text-section text-ground-ink">RuneDivider</h2>
        <RuneDivider />
        <RuneDivider rune="fehu" />
        <div className="dm-wood p-4">
          <RuneDivider on="wood" rune="gebo" />
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-label="Logo y no-madera">
        <h2 className="font-display text-section text-ground-ink">Logo, and what is not wood</h2>
        <div className="flex items-end gap-6 text-brand">
          <Logo className="h-4 w-4" />
          <Logo className="h-6 w-6" />
          <Logo className="h-10 w-10" />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="primary">
            A button (not wood)
          </Button>
          <div className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4 text-ui text-ink">
            A card (not wood)
          </div>
        </div>
      </section>
    </main>
  );
}
