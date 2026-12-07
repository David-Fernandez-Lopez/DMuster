import Link from "next/link";

import StatusIcon from "@/components/status/StatusIcon";

interface DayChipProps {
  /** The day, already formatted («vie 12 dic»). */
  label: string;
  /** Viable with someone playing remotely. */
  online: boolean;
  /** «Sí» or «Online», already translated. */
  word: string;
  href: string;
}

/**
 * One viable day on the campaign summary (RW-16): the state's icon, the day and the word, as a link to that month of the
 * calendar. The state's colour only tints the pill and the icon: the words are in ink, so they read on every palette.
 *
 * @param {DayChipProps} props
 * @returns {JSX.Element}
 */
export default function DayChip({ label, online, word, href }: DayChipProps) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-control)] px-3 text-ui font-semibold text-ink hover:underline focus-visible:outline-2 focus-visible:outline-brand ${
        online ? "bg-o-soft" : "bg-s-soft"
      }`}
    >
      <StatusIcon kind={online ? "O" : "S"} className={`h-4 w-4 ${online ? "text-o" : "text-s"}`} />
      {label}
      <span className="font-normal">· {word}</span>
    </Link>
  );
}
