import Icon from "./Icon";

interface ArchivedSealProps {
  /** The translated word. */
  label: string;
  /** `stamp` is the round, tilted one of the archived cards; `pill` (default) the one on wood. */
  variant?: "pill" | "stamp";
  /** The year it was archived, shown by the stamp. */
  year?: number;
  /** Layout utilities only. */
  className?: string;
}

/**
 * The seal of an archived campaign (RW-15): a lock and the word on a cream pill, readable on wood and on cards, or (RW-24) a
 * round stamp with the word and the year. Colour never alone: the word is always there.
 *
 * @param {ArchivedSealProps} props
 * @returns {JSX.Element}
 */
export default function ArchivedSeal({ label, variant = "pill", year, className = "" }: ArchivedSealProps) {
  if (variant === "stamp") {
    return (
      <span
        className={`flex h-20 w-20 shrink-0 -rotate-12 flex-col items-center justify-center rounded-full border-[3px] border-double border-brand text-label font-bold uppercase text-brand ${className}`}
      >
        <span>{label}</span>
        <span>{year}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-bg-elevated px-2.5 py-0.5 text-help font-semibold text-ink ${className}`}
    >
      <Icon name="lock" className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}
