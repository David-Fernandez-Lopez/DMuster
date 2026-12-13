import type { ElementType, ReactNode, Ref } from "react";

import type { PerchSide } from "@/lib/fairy/perches";

interface WoodProps {
  /** The element to render: a landmark such as `header` or `section`, or a plain `div`. */
  as?: ElementType;
  /** Carve the groove 5 px inside the edge (every wood piece but a bare strip). Defaults to true. */
  groove?: boolean;
  className?: string;
  children?: ReactNode;
  /** For a panel that something points at (`aria-controls`). */
  id?: string;
  /** A ref to the element (React 19 passes it as a prop). */
  ref?: Ref<HTMLElement>;
  /** Makes the piece a perch of the companion fairy (FA-01): its name, and where on its top edge she sits. */
  fairyPerch?: string;
  fairyPerchSide?: PerchSide;
}

/**
 * The walnut surface of the app's structure (RW-09): navigation bar, screen, modal and panel
 * headers, the calendar frame. Wood is structure, never content: not on buttons, not on cards, not
 * as a state fill (`woodUsage.test.ts` guards it). The recipe lives in globals.css (`.dm-wood`).
 *
 * @param {WoodProps} props
 * @returns {JSX.Element}
 */
export default function Wood({
  as: Tag = "div",
  groove = true,
  className = "",
  children,
  id,
  ref,
  fairyPerch,
  fairyPerchSide,
}: WoodProps) {
  return (
    <Tag
      id={id}
      ref={ref}
      className={`dm-wood ${groove ? "dm-groove" : ""} ${className}`}
      data-fairy-perch={fairyPerch}
      data-fairy-perch-side={fairyPerch ? fairyPerchSide : undefined}
    >
      {children}
    </Tag>
  );
}
