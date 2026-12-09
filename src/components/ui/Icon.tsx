import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Ellipsis,
  Info,
  Lock,
  MapPin,
  Menu,
  Minus,
  Pencil,
  Plus,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";

/** The stroke every icon is drawn with, in the generic set and in our own. */
export const ICON_STROKE = 1.75;

/** Generic icons, from lucide-react. */
const GENERIC = {
  menu: Menu,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  "chevron-up": ChevronUp,
  "chevron-down": ChevronDown,
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  ellipsis: Ellipsis,
  lock: Lock,
  info: Info,
  pencil: Pencil,
  trash: Trash2,
  copy: Copy,
  plus: Plus,
  minus: Minus,
  x: X,
  check: Check,
  calendar: Calendar,
  "map-pin": MapPin,
} satisfies Record<string, LucideIcon>;

/**
 * Icons of our own, drawn on a 24 × 24 grid for what carries meaning in DMuster: the five
 * answers (each with its own silhouette, so the states never depend on colour), critical and
 * fumble, the confirmed-game seal, and retired and fallen characters. Paths are the design
 * set's (docs/rework/design/icons), kept verbatim except the seal.
 */
const OWN = {
  "status-s": <path d="M4.5 12.5l5 5L19.5 7" />,
  "status-o": (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M8.5 20h7M12 16.5V20" />
    </>
  ),
  "status-t": (
    <>
      <path d="M8.8 8.5a3.3 3.3 0 1 1 4.7 3c-1 .5-1.5 1.3-1.5 2.4V15" />
      <circle cx="12" cy="18.6" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  "status-n": <path d="M6 6l12 12M18 6L6 18" />,
  "status-b": (
    <path d="M6 3h12M6 21h12M7.5 3c0 5.5 9 5.5 9 9s-9 3.5-9 9M16.5 3c0 5.5-9 5.5-9 9s9 3.5 9 9" />
  ),
  // No answer yet: a dashed ring.
  "status-none": <circle cx="12" cy="12" r="8" strokeDasharray="3 3" />,
  crit: <path d="M12 2.5l2.4 7.1 7.1 2.4-7.1 2.4L12 21.5l-2.4-7.1L2.5 12l7.1-2.4z" fill="currentColor" />,
  fumble: <path d="M14 2L4.5 13.5h6.3L9 22l10.5-12.6h-6.6z" />,
  // The rune fehu. The design set drew a ringed cross here, too close to the "Celtic cross" far-right groups use.
  seal: <path d="M9 3v18M9 7.5l6.5-4M9 13l6.5-4" />,
  retired: (
    <>
      <path d="M6 4.5h10a3 3 0 0 1 3 3V19H9a3 3 0 0 1-3-3zM6 4.5a2.2 2.2 0 0 0 0 4.4h3" />
      <path d="M10 12h6M10 15h4" />
    </>
  ),
  fallen: (
    <>
      <path d="M12 3a7.5 7.5 0 0 0-7.5 7.5c0 2.6 1.2 4.3 3 5.3V19.5h9v-3.7c1.8-1 3-2.7 3-5.3A7.5 7.5 0 0 0 12 3z" />
      <circle cx="9" cy="11" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15" cy="11" r="1.3" fill="currentColor" stroke="none" />
      <path d="M11 19.5v-2M13 19.5v-2" />
    </>
  ),
} satisfies Record<string, React.ReactNode>;

export type IconName = keyof typeof GENERIC | keyof typeof OWN;

/** Every icon name, for tests and tooling. */
export const ICON_NAMES = [...Object.keys(GENERIC), ...Object.keys(OWN)] as IconName[];

interface IconProps {
  name: IconName;
  /** Size and colour utilities (the stroke follows `currentColor`). Defaults to 16 px. */
  className?: string;
  /**
   * Accessible name. Leave it out when the icon sits next to text that already says it, or
   * inside a button that carries its own `aria-label`: it is then hidden from assistive technology.
   */
  label?: string;
}

/**
 * The one icon component of the app: lucide-react for the generic icons and DMuster's own set
 * for what carries meaning, all at a 1.75 stroke. Decorative unless given a `label`.
 *
 * @param {IconProps} props
 * @returns {JSX.Element}
 */
export default function Icon({ name, className = "h-4 w-4", label }: IconProps) {
  const a11y = label ? ({ role: "img", "aria-label": label } as const) : ({ "aria-hidden": true } as const);

  if (name in GENERIC) {
    const Generic = GENERIC[name as keyof typeof GENERIC];
    return <Generic strokeWidth={ICON_STROKE} className={`shrink-0 ${className}`} {...a11y} />;
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={ICON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      {...a11y}
    >
      {OWN[name as keyof typeof OWN]}
    </svg>
  );
}
