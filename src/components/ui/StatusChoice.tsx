import StatusIcon, { type StatusKind } from "@/components/status/StatusIcon";

import Icon from "./Icon";

interface StatusChoiceProps {
  /** Which answer (or viability tier) this button stands for. */
  status: Exclude<StatusKind, "NONE">;
  /** Whether it is the chosen one: `aria-pressed`, the state's fill and dark text. */
  pressed: boolean;
  /** The full name, for assistive technology (e.g. "Sí (Online)"). */
  label: string;
  /** The short word shown with the icon (e.g. "Online"). */
  shortLabel: string;
  onPress: () => void;
  disabled?: boolean;
  /** `stack` puts the word under the icon, `row` beside it, `auto` decides by the container's width (a 360 px phone stacks). */
  layout?: "auto" | "stack" | "row";
  /** Add a tick after the word when pressed: a second cue beyond the fill, for filters that can be switched off. */
  mark?: boolean;
  className?: string;
}

const LAYOUT = {
  auto: "flex-col @sm:flex-row",
  stack: "flex-col text-help",
  row: "flex-row",
} as const;

/**
 * An answer button of the availability toggle and the viability filters (RW-10): the state's icon and
 * a short word, with `aria-pressed`. Not chosen it is muted, with no coloured ring; chosen it carries
 * the state's own fill with the dark `on-status` text. In `auto` layout the word drops under the icon
 * when the surrounding `@container` is narrower than 24 rem, so four of them fit a 360 px phone.
 * Pressing the chosen one again is up to the owner (the availability toggle clears the answer).
 *
 * @param {StatusChoiceProps} props
 * @returns {JSX.Element}
 */
export default function StatusChoice({
  status,
  pressed,
  label,
  shortLabel,
  onPress,
  disabled,
  layout = "auto",
  mark = false,
  className = "",
}: StatusChoiceProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={label}
      className={`dm-btn dm-status dm-status-${status.toLowerCase()} gap-1 px-1 py-1 @sm:gap-1.5 ${LAYOUT[layout]} ${className}`.trim()}
    >
      <StatusIcon kind={status} className="h-4 w-4" />
      <span className="whitespace-nowrap">{shortLabel}</span>
      {mark && pressed ? <Icon name="check" /> : null}
    </button>
  );
}
