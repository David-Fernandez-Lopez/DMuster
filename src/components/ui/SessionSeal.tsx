import Icon from "./Icon";

interface SessionSealProps {
  /** The word, already translated ("Confirmada"). */
  label: string;
  /** The session's time, already formatted ("20:00 · 4 h", "Todo el día"). */
  time?: string;
  /** Just the seal, for a crowded header: the word is kept for screen readers. */
  compact?: boolean;
  className?: string;
}

/**
 * The seal of a confirmed session (RW-13): the own `seal` icon (never a ✓, which means «Sí»), the word and the time on a
 * `brand` fill with `on-brand` text. Colour never alone: icon and word are always there.
 *
 * @param {SessionSealProps} props
 * @returns {JSX.Element}
 */
export default function SessionSeal({ label, time, compact = false, className = "" }: SessionSealProps) {
  if (compact) {
    return (
      <span className={`inline-flex shrink-0 text-brand ${className}`}>
        <Icon name="seal" className="h-4 w-4" />
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-brand px-2 py-0.5 text-help font-semibold text-on-brand ${className}`}
    >
      <Icon name="seal" className="h-3.5 w-3.5" />
      {label}
      {time ? <span className="font-normal">· {time}</span> : null}
    </span>
  );
}
