import type { InputHTMLAttributes, ReactNode } from "react";

import Icon from "./Icon";

type SwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "role" | "className" | "children"> & {
  /** What the switch decides, always visible. */
  label: ReactNode;
  /** One muted line under the label. */
  hint?: ReactNode;
  /** Layout utilities for the whole row. */
  className?: string;
};

/**
 * An on/off switch with visible text (RW-13), built on a native `<input type="checkbox" role="switch">`: it submits inside a
 * `<form>` by its `name`, Space flips it without any script, and it renders on the server. Controlled (`checked` +
 * `onChange`) or not (`defaultChecked`). The thumb carries a tick when on, so the state never rests on colour.
 *
 * @param {SwitchProps} props
 * @returns {JSX.Element}
 */
export default function Switch({ label, hint, className = "", ...input }: SwitchProps) {
  return (
    <label
      className={`flex min-h-[44px] cursor-pointer items-center gap-3 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 ${className}`}
    >
      <span className="relative inline-flex h-6 w-11 shrink-0">
        <input
          {...input}
          type="checkbox"
          role="switch"
          className="peer absolute inset-0 h-full w-full cursor-[inherit] appearance-none rounded-full border border-border bg-bg transition-colors checked:border-brand checked:bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink-muted text-bg-elevated transition-transform peer-checked:translate-x-5 peer-checked:bg-bg-elevated peer-checked:text-brand [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
        >
          <Icon name="check" className="h-3 w-3" />
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-ui text-ink">{label}</span>
        {hint ? <span className="block text-help text-ink-muted">{hint}</span> : null}
      </span>
    </label>
  );
}
