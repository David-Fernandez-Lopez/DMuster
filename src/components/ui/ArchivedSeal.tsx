import Icon from "./Icon";

/**
 * The seal of an archived campaign (RW-15): a lock and the word on a cream pill, readable on wood and on cards. Colour never
 * alone: icon and word are always there.
 *
 * @param {{ label: string; className?: string }} props - The translated word and layout utilities.
 * @returns {JSX.Element}
 */
export default function ArchivedSeal({ label, className = "" }: { label: string; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-bg-elevated px-2.5 py-0.5 text-help font-semibold text-ink ${className}`}
    >
      <Icon name="lock" className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}
