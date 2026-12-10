import type { ReactNode } from "react";

import Avatar from "@/components/ui/Avatar";

/**
 * The "empate" pill shown next to tied entries.
 *
 * @param {{ label: string }} props - The translated word.
 * @returns {JSX.Element}
 */
export function TiePill({ label }: { label: string }) {
  return (
    <span className="inline-block rounded-full border border-brand px-[7px] text-label font-bold text-brand">
      {label}
    </span>
  );
}

/**
 * Horizontal bar: soft track, brand fill (or the given colours).
 *
 * @param {object} props - Component props.
 * @param {number} props.percent - Fill width, 0..100.
 * @param {number} [props.height] - Track height in px.
 * @param {string} [props.fill] - CSS colour of the fill (default brand).
 * @param {string} [props.track] - Track colour class.
 * @param {string} [props.trackColor] - CSS colour of the track; replaces `track` when given.
 * @returns {JSX.Element}
 */
export function HBar({
  percent,
  height = 10,
  fill = "var(--color-brand)",
  track = "bg-brand-soft",
  trackColor,
}: {
  percent: number;
  height?: number;
  fill?: string;
  track?: string;
  trackColor?: string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{ height, ...(trackColor ? { background: trackColor } : {}) }}
      className={`overflow-hidden rounded-full ${trackColor ? "" : track}`}
    >
      <div
        style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: fill }}
        className="h-full rounded-full"
      />
    </div>
  );
}

/**
 * Informative note shown when a period has few sessions (never hides data).
 *
 * @param {{ children: ReactNode }} props - The message.
 * @returns {JSX.Element}
 */
export function FewDataNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-[10px] rounded-[var(--radius-card)] bg-brand-soft px-[14px] py-3 text-help leading-normal">
      <span aria-hidden="true" className="font-extrabold text-brand">
        i
      </span>
      <span>{children}</span>
    </div>
  );
}

/**
 * Section title (h2, Cinzel 17).
 *
 * @param {{ children: ReactNode }} props - The title.
 * @returns {JSX.Element}
 */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-[10px] font-display text-section font-semibold text-ground-ink">
      {children}
    </h2>
  );
}

/**
 * Chip with a person's initial and a count ("Adri · 1").
 *
 * @param {{ name: string; initials?: string | null; count: number }} props - The person, their avatar letters and the count.
 * @returns {JSX.Element}
 */
export function PersonChip({ name, initials = null, count }: { name: string; initials?: string | null; count: number }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-border bg-bg py-[3px] pl-[3px] pr-[10px] text-help font-semibold">
      <Avatar name={name} initials={initials} size="xs" />
      {name} · {count}
    </span>
  );
}
