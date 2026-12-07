import type { ReactNode } from "react";

interface CompactRowProps {
  /** An avatar, a date, a badge: what the row is about at a glance. */
  leading?: ReactNode;
  /** The row's name. Truncates. */
  title: ReactNode;
  /** One line under it. Truncates. */
  subtitle?: ReactNode;
  /** Labels after the text (role, "Opcional"…). */
  tags?: ReactNode;
  /** The row's action or ⋯ menu, at the end. */
  action?: ReactNode;
  /** Extra controls under the text, for rows that carry more than one action. */
  below?: ReactNode;
  /**
   * Marks a row apart from the rest (a campaign's DM): `data-highlight`, which the list styles, and the subtitle in full
   * ink, since muted ink does not reach 4.5:1 on the brand tint. Never the only sign: say it in words too.
   */
  highlight?: boolean;
}

/**
 * The compact row of a list of people, days or holidays (RW-13): leading · text · labels · action, at least 44 px high, with
 * a hairline between rows. Renders an `<li>`: put it in a `<ul>` (the list card gives it its border).
 *
 * @param {CompactRowProps} props
 * @returns {JSX.Element}
 */
export default function CompactRow({ leading, title, subtitle, tags, action, below, highlight = false }: CompactRowProps) {
  return (
    <li data-highlight={highlight || undefined} className="border-b-[1px] border-border py-3 last:border-b-0">
      <div className="flex min-h-[44px] items-center gap-3">
        {leading}
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold text-ink">{title}</div>
          {subtitle ? <div className={`truncate text-help ${highlight ? "text-ink" : "text-ink-muted"}`}>{subtitle}</div> : null}
        </div>
        {tags ? <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">{tags}</div> : null}
        {action}
      </div>
      {below ? <div className="mt-1 pl-0">{below}</div> : null}
    </li>
  );
}
