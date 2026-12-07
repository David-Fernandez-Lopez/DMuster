import type { ElementType, ReactNode, Ref } from "react";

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
}

/**
 * The walnut surface of the app's structure (RW-09): navigation bar, screen, modal and panel
 * headers, the calendar frame. Wood is structure, never content: not on buttons, not on cards, not
 * as a state fill (`woodUsage.test.ts` guards it). The recipe lives in globals.css (`.dm-wood`).
 *
 * @param {WoodProps} props
 * @returns {JSX.Element}
 */
export default function Wood({ as: Tag = "div", groove = true, className = "", children, id, ref }: WoodProps) {
  return (
    <Tag id={id} ref={ref} className={`dm-wood ${groove ? "dm-groove" : ""} ${className}`}>
      {children}
    </Tag>
  );
}
