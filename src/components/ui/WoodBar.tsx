import type { ReactNode } from "react";

import Wood from "./Wood";

/**
 * The navigation bar's wood: a `header` landmark with the carved groove. RW-14 fills it with the
 * logo, the links and the menu button; the current link gets the pill that `globals.css` gives
 * `[aria-current="page"]` on wood (brand in Bosque, cream in Pergamino).
 *
 * @param {{ children: ReactNode; className?: string }} props
 * @returns {JSX.Element}
 */
export default function WoodBar({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <Wood as="header" className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 ${className}`}>
      {children}
    </Wood>
  );
}
