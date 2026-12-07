"use client";

import { useState } from "react";

import AutoTextarea from "@/components/ui/AutoTextarea";
import InfoTip from "@/components/ui/InfoTip";
import SegmentedControl from "@/components/ui/SegmentedControl";
import Stepper from "@/components/ui/Stepper";
import Switch from "@/components/ui/Switch";

/**
 * The interactive pieces of the kit with their own state, for `/dev/kit`.
 *
 * @returns {JSX.Element}
 */
export default function KitDemo() {
  const [on, setOn] = useState(true);
  const [min, setMin] = useState(4);
  const [choice, setChoice] = useState("pending");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Switch checked={on} onChange={(event) => setOn(event.target.checked)} label="Mostrar otras partidas" hint="Controlado" className="flex-1" />
        <InfoTip label="Interruptor">Un interruptor con texto visible. La ficha del pulgar marca el estado.</InfoTip>
      </div>
      <Switch defaultChecked={false} name="demo" label="Sin controlar, apagado" />
      <Switch defaultChecked disabled label="Deshabilitado, encendido" />
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-ui text-ink">Mínimo de jugadores</span>
        <Stepper label="Mínimo de jugadores" value={min} min={0} max={7} total={7} onChange={setMin} format={(v) => (v === 0 ? "Sin mínimo" : `${v} de 7`)} />
      </div>
      <SegmentedControl
        label="Vista"
        value={choice}
        onChange={setChoice}
        options={[
          { value: "pending", label: "Pendientes" },
          { value: "all", label: "Todas" },
        ]}
      />
      <AutoTextarea aria-label="Texto que crece" defaultValue={"Una línea.\nOtra más.\nY otra."} />
    </div>
  );
}
