import Icon from "@/components/ui/Icon";

/**
 * A confirmed session in a day's cell or row (RW-20): the seal, the campaign's tag and the start time. The user's own on the
 * brand; another campaign's muted and outlined. The full name is for screen readers.
 *
 * @param {object} props - Component props.
 * @param {string} props.tag - The campaign's tag.
 * @param {string} props.label - The whole thing in words.
 * @param {string | null} props.time - "HH:MM", or `null` for all day.
 * @param {boolean} [props.foreign] - A campaign the user is not in.
 * @param {boolean} [props.alwaysTime] - Keeps the time on a phone too (the list has the room, a month cell does not).
 * @returns {JSX.Element}
 */
export default function SessionChip({
  tag,
  label,
  time,
  foreign = false,
  alwaysTime = false,
}: {
  tag: string;
  label: string;
  time: string | null;
  foreign?: boolean;
  alwaysTime?: boolean;
}) {
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1 rounded-[var(--radius-control)] px-1 py-0.5 text-label font-extrabold md:px-2 md:py-1 md:text-help ${
        foreign ? "border border-border font-semibold text-ink-muted" : "bg-brand text-on-brand"
      }`}
    >
      <Icon name="seal" className="h-3 w-3 shrink-0" />
      <span aria-hidden="true" className="uppercase">
        {tag}
      </span>
      {time ? (
        <span aria-hidden="true" className={alwaysTime ? "" : "max-md:hidden"}>
          {time}
        </span>
      ) : null}
      <span className="sr-only">{label}</span>
    </span>
  );
}
