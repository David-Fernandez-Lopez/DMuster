"use client";

import Link from "next/link";

import Icon from "./Icon";

export interface SegmentedOption {
  value: string;
  label: string;
  /** Present on every option: the control is made of links (a view kept in the URL). */
  href?: string;
}

interface SegmentedControlProps {
  /** The group's accessible name. */
  label: string;
  options: SegmentedOption[];
  /** Takes the whole width, with equal segments (a form field). Not for links. */
  fill?: boolean;
  /** The chosen option's value. */
  value: string;
  /** Buttons: called with the value of the one pressed. */
  onChange?: (value: string) => void;
  /** Submit buttons: the form field's name; each option posts its `value`. */
  name?: string;
  /** Disables the buttons (a save is running). */
  disabled?: boolean;
}

const BASE =
  "inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-ui font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand disabled:opacity-60";

/**
 * One segmented control for every «pick one of a few» (RW-13): the active segment is filled with `brand` **and** carries a tick,
 * so the choice never rests on colour. Three kinds, by what it is given: `href` on each option (links, `aria-current`), `onChange`
 * (toggle buttons, `aria-pressed`) or `name` (submit buttons of a form). The tick's room is always reserved, so segments do not
 * move when the choice changes; it is `aria-hidden`, so each segment's accessible name is just its label.
 *
 * @param {SegmentedControlProps} props
 * @returns {JSX.Element}
 */
export default function SegmentedControl({ label, options, value, onChange, name, disabled = false, fill = false }: SegmentedControlProps) {
  const isLinks = options.every((option) => option.href);
  const shell = "inline-flex overflow-hidden rounded-[var(--radius-control)] border border-border bg-bg-elevated";

  /**
   * The segment's content: the reserved tick room and the label.
   *
   * @param {boolean} active - Whether it is the chosen one.
   * @param {string} text - The label.
   * @returns {JSX.Element} The inside of the segment.
   */
  const inside = (active: boolean, text: string) => (
    <>
      <span aria-hidden="true" className="inline-flex h-3.5 w-3.5 items-center justify-center">
        {active ? <Icon name="check" className="h-3.5 w-3.5" /> : null}
      </span>
      {text}
    </>
  );
  const tone = (active: boolean) => (active ? "bg-brand text-on-brand" : "text-ink hover:bg-brand-soft");

  if (isLinks) {
    return (
      <nav aria-label={label} className={shell}>
        {options.map((option) => (
          <Link
            key={option.value}
            href={option.href!}
            aria-current={option.value === value ? "page" : undefined}
            className={`${BASE} ${tone(option.value === value)}`}
          >
            {inside(option.value === value, option.label)}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <div role="group" aria-label={label} className={fill ? `${shell} w-full` : shell}>
      {options.map((option) => (
        <button
          key={option.value}
          type={name ? "submit" : "button"}
          name={name}
          value={name ? option.value : undefined}
          aria-pressed={option.value === value}
          disabled={disabled}
          onClick={name ? undefined : () => onChange?.(option.value)}
          className={`${BASE} ${tone(option.value === value)} ${fill ? "flex-1 justify-center" : ""}`}
        >
          {inside(option.value === value, option.label)}
        </button>
      ))}
    </div>
  );
}
