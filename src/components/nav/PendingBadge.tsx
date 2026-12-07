interface PendingBadgeProps {
  /** How many days are waiting for an answer. Nothing is drawn at 0. */
  count: number;
  /** The words for screen readers: «12 días por responder». */
  label: string;
  className?: string;
}

/**
 * The counter of the navigation bar (RW-14): a small amber pill with the number (`99+` above 99), on «Mi disponibilidad» and on the ☰
 * button. The number is for the eyes; the words («N días por responder») are for screen readers. Amber is the «tal vez» token, whose
 * dark text on its fill is already checked on every palette. The number is the content, so colour is never the only signal.
 *
 * @param {PendingBadgeProps} props
 * @returns {JSX.Element | null} The pill, or nothing when there is nothing pending.
 */
export default function PendingBadge({ count, label, className = "" }: PendingBadgeProps) {
  if (count <= 0) {
    return null;
  }
  return (
    <>
      <span
        aria-hidden="true"
        className={`inline-flex min-w-5 items-center justify-center rounded-full bg-t-fill px-1.5 text-label font-extrabold text-on-status ${className}`}
      >
        {count > 99 ? "99+" : count}
      </span>
      <span className="sr-only">{label}</span>
    </>
  );
}
