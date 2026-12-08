import { notFound } from "next/navigation";
import { Suspense } from "react";

import Avatar from "@/components/ui/Avatar";
import CampaignBadge from "@/components/ui/CampaignBadge";
import CharacterName from "@/components/ui/CharacterName";
import CompactRow from "@/components/ui/CompactRow";
import EmptyState from "@/components/ui/EmptyState";
import SegmentedControl from "@/components/ui/SegmentedControl";
import SessionSeal from "@/components/ui/SessionSeal";
import Skeleton, { SkeletonGroup } from "@/components/ui/Skeleton";
import Tabs from "@/components/ui/Tabs";

import KitDemo from "./KitDemo";

/**
 * Development-only showcase of the shared kit (RW-13): every piece in every state, to look at in both themes and the
 * colour-blind modes and to run the checks on. Answers 404 in production.
 *
 * @returns {JSX.Element}
 */
export default function KitShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-list flex-col gap-8 px-4 py-8">
      <h1 className="font-display text-title text-ground-ink">El kit de piezas</h1>

      <section aria-label="Insignias" className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
        <h2 className="font-display text-section text-ink">CampaignBadge</h2>
        <div className="flex flex-wrap items-center gap-3">
          {[0, 1, 2, 3, 4, 5].map((slot) => (
            <CampaignBadge key={slot} tag={["AC", "OR", "CP", "PO", "VE", "VA"][slot]} colorSlot={slot} shape="circle" />
          ))}
          <CampaignBadge tag="AC" colorSlot={0} shape="circle" size="sm" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {[0, 1, 2, 3, 4, 5].map((slot) => (
            <CampaignBadge key={slot} tag={["AC", "OR", "CP", "PO", "VE", "VA"][slot]} colorSlot={slot} />
          ))}
          <CampaignBadge tag="AC" colorSlot={0} status="S" />
          <CampaignBadge tag="OR" colorSlot={1} status="O" size="sm" />
          <CampaignBadge tag="CP" colorSlot={2} status="T" />
          <CampaignBadge tag="PO" colorSlot={3} status="N" />
          <CampaignBadge tag="VE" colorSlot={4} status="B" />
        </div>
        <div className="flex items-center gap-3">
          <Avatar name="Ana" size="xs" />
          <Avatar name="Ana" size="sm" />
          <Avatar name="Ana" size="md" />
          <Avatar name="Ana" size="lg" />
        </div>
      </section>

      <section aria-label="Filas" className="flex flex-col gap-3">
        <h2 className="font-display text-section text-ground-ink">CompactRow, CharacterName, SessionSeal</h2>
        <ul className="rounded-[var(--radius-card)] border border-border bg-bg-elevated px-4">
          <CompactRow
            leading={<Avatar name="Ana" />}
            title={<CharacterName context="organisation" playerName="Ana" character={{ name: "Shallan", concept: "Tejedora de luz" }} />}
            subtitle="Jugador"
            tags={<span className="text-label font-bold uppercase text-brand">Opcional</span>}
          />
          <CompactRow
            leading={<Avatar name="Diego" />}
            title={<CharacterName context="organisation" playerName="Diego" character={{ name: "Adolin", status: "FALLEN" }} />}
            subtitle="Jugador"
          />
          <CompactRow leading={<Avatar name="Paola" />} title={<CharacterName context="organisation" playerName="Paola" isDm />} subtitle="Máster" />
          <CompactRow
            leading={<Avatar name="Marcos" />}
            title={<CharacterName context="organisation" playerName="Marcos" />}
            below={<span className="text-help text-ink-muted">Controles extra bajo el texto</span>}
          />
        </ul>
        <div className="flex flex-wrap items-start gap-6 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
          <CharacterName context="table" playerName="Ana" character={{ name: "Shallan" }} className="font-semibold text-ink" />
          <CharacterName context="table" playerName="Lucía" character={{ name: "Jasnah", status: "RETIRED" }} className="font-semibold text-ink" />
          <CharacterName context="table" playerName="Paola" isDm className="font-semibold text-ink" />
          <SessionSeal label="Confirmada" time="20:00 · 4 h" />
          <SessionSeal label="Confirmada" compact />
        </div>
      </section>

      <section aria-label="Controles" className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
        <h2 className="font-display text-section text-ink">Switch, Stepper, InfoTip, SegmentedControl, AutoTextarea</h2>
        <KitDemo />
        <SegmentedControl
          label="Vista por enlaces"
          value="tabla"
          options={[
            { value: "tabla", label: "Tabla", href: "/dev/kit?vista=tabla" },
            { value: "lista", label: "Lista", href: "/dev/kit?vista=lista" },
          ]}
        />
      </section>

      <section aria-label="Pestañas" className="flex flex-col gap-3">
        <h2 className="font-display text-section text-ground-ink">Tabs</h2>
        <Suspense>
          <Tabs
            label="Pestañas de muestra"
            items={[
              { href: "/dev/kit", label: "Resumen", exact: true },
              { href: "/dev/kit/jugadores", label: "Jugadores", badge: 7 },
              { href: "/dev/kit/ajustes", label: "Ajustes" },
            ]}
          />
        </Suspense>
      </section>

      <section aria-label="Estados vacíos" className="grid gap-4 sm:grid-cols-2">
        <EmptyState illustration="rune" title="Nada pendiente" text="Todo respondido. La piedra guarda silencio." />
        <EmptyState illustration="dice" title="Ningún dado ha rodado" text="Cuando alguien saque un crítico, quedará escrito." action={{ label: "Ver el registro", href: "/campaigns" }} />
        <EmptyState illustration="map" title="El mapa está en blanco" text="Aún no hay partidas en el camino." />
        <EmptyState illustration="scroll" title="El pergamino espera" text="Todavía no hay nada escrito." />
      </section>

      <section aria-label="Carga" className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
        <h2 className="font-display text-section text-ink">Skeleton</h2>
        <SkeletonGroup className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Skeleton shape="circle" />
            <Skeleton className="w-1/2" />
          </div>
          <Skeleton shape="block" />
        </SkeletonGroup>
      </section>
    </main>
  );
}
