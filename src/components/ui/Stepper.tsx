"use client";

import { useId } from "react";
import { useTranslation } from "react-i18next";

import Button from "./Button";

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  /** What it counts, for the buttons' names ("Mínimo de jugadores"). */
  label: string;
  /** Shows «value de total» ("4 de 7"). */
  total?: number;
  /** Replaces the text between the buttons (for example «Sin mínimo» at 0). */
  format?: (value: number) => string;
  disabled?: boolean;
}

/**
 * A − / + stepper with its total (RW-13): two 44 px buttons around the value («4 de 7»), disabled at the ends. The value is an
 * `<output>` announced politely; there is no second semantics (no spinbutton), the buttons are the control.
 *
 * @param {StepperProps} props
 * @returns {JSX.Element}
 */
export default function Stepper({ value, onChange, min = 0, max, label, total, format, disabled = false }: StepperProps) {
  const { t } = useTranslation();
  const outputId = useId();
  const text = format ? format(value) : total !== undefined ? t("stepper.of", { value, total }) : String(value);

  return (
    <div role="group" aria-label={label} className="inline-flex items-stretch gap-1">
      <Button
        variant="icon"
        icon="minus"
        label={t("stepper.decrease", { label })}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
      />
      <output
        id={outputId}
        aria-live="polite"
        className="flex min-w-[5.5rem] items-center justify-center rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui font-semibold text-ink"
      >
        {text}
      </output>
      <Button
        variant="icon"
        icon="plus"
        label={t("stepper.increase", { label })}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
      />
    </div>
  );
}
