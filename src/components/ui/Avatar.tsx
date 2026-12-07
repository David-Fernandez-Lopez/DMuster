const SIZE = {
  xs: "h-5 w-5 text-label",
  sm: "h-7 w-7 text-help",
  md: "h-9 w-9 text-ui",
  lg: "h-16 w-16 text-section",
} as const;

interface AvatarProps {
  /** The person's name: the initial is taken from it. */
  name?: string;
  /** A short mark to show instead of an initial (the statistics use "="). */
  mark?: string;
  size?: keyof typeof SIZE;
  /** Layout utilities only. */
  className?: string;
}

/**
 * A person's avatar (RW-13): their initial on `brand-soft`. Never a chosen colour — people do not pick one (decision 47) —
 * and decorative, because the name is always beside it.
 *
 * @param {AvatarProps} props
 * @returns {JSX.Element}
 */
export default function Avatar({ name = "", mark, size = "md", className = "" }: AvatarProps) {
  const initial = mark ?? (Array.from(name.trim())[0] ?? "").toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-extrabold uppercase text-brand ${SIZE[size]} ${className}`}
    >
      {initial}
    </span>
  );
}
