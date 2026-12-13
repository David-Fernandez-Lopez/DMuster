import type { ReactNode } from "react";

import type { PerchSide } from "@/lib/fairy/perches";

import Wood from "./Wood";

interface WoodFrameProps {
  /** Above the content, e.g. the month and its controls. */
  header?: ReactNode;
  /** Below the content, e.g. the legend. */
  footer?: ReactNode;
  /** Accessible name of the region. */
  label?: string;
  className?: string;
  children: ReactNode;
  /** Makes the frame a perch of the companion fairy (FA-01), and where on its top edge she sits. */
  fairyPerch?: string;
  fairyPerchSide?: PerchSide;
}

/**
 * The wood frame around the calendar: the grid sits inside it, with room for a header and a footer
 * on the wood itself. Its content (the grid) keeps its own surface: wood is the frame, not the cells.
 *
 * @param {WoodFrameProps} props
 * @returns {JSX.Element}
 */
export default function WoodFrame({
  header,
  footer,
  label,
  className = "",
  children,
  fairyPerch,
  fairyPerchSide,
}: WoodFrameProps) {
  return (
    <Wood as="section" className={`p-5 ${className}`} fairyPerch={fairyPerch} fairyPerchSide={fairyPerchSide}>
      {label ? <h2 className="sr-only">{label}</h2> : null}
      {header ? <div className="mb-3 flex flex-wrap items-center gap-3">{header}</div> : null}
      {children}
      {footer ? <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-help text-wood-muted">{footer}</div> : null}
    </Wood>
  );
}
