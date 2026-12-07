"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import PendingBadge from "@/components/nav/PendingBadge";

export type NavLinkItem = {
  href: string;
  label: string;
  /** Days waiting for an answer, drawn as the amber counter after the label. */
  badge?: number;
  /** The counter's words for screen readers («12 días por responder»). */
  badgeLabel?: string;
};

/** Layout of the links: inline row (desktop) or stacked column (the ☰ panel). */
export type NavLinksOrientation = "horizontal" | "vertical";

/**
 * Determines whether a nav destination should be highlighted for the current
 * path. The calendar item (`/`) matches only the home path; every other item
 * matches its own path or any nested route (e.g. `/campaigns/new` highlights
 * Campañas).
 *
 * @param {string} href - The nav item's destination.
 * @param {string} pathname - The current pathname.
 * @returns {boolean} True when the item represents the active section.
 */
export function isActive(href: string, pathname: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The links of the wooden bar (RW-14), with active-route highlight. They sit on wood: `wood-muted` ink, `wood-ink` on hover, and the
 * current one takes the pill that `globals.css` gives `[aria-current="page"]` on wood (brand in Bosque, cream in Pergamino). A link never
 * breaks onto two lines. Renders inline (desktop) or stacked full-width for the ☰ panel (`orientation="vertical"`), where `onNavigate`
 * lets the caller close the menu once a destination is chosen.
 *
 * @param {object} props - Component props.
 * @param {NavLinkItem[]} props.items - Nav destinations to render.
 * @param {NavLinksOrientation} [props.orientation] - Inline row or stacked column.
 * @param {() => void} [props.onNavigate] - Called after a link is tapped (e.g. to close the mobile menu).
 * @returns {JSX.Element}
 */
export default function NavLinks({
  items,
  orientation = "horizontal",
  onNavigate,
  label,
}: {
  items: NavLinkItem[];
  orientation?: NavLinksOrientation;
  onNavigate?: () => void;
  /** The `<nav>`'s accessible name. */
  label?: string;
}) {
  const pathname = usePathname();
  const vertical = orientation === "vertical";

  return (
    <nav aria-label={label} className={vertical ? "flex flex-col items-stretch divide-y divide-black/60" : "flex items-center gap-1"}>
      {items.map((item) => {
        const active = isActive(item.href, pathname);
        const link = (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={`flex min-h-[44px] items-center gap-2 rounded-full text-ui font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wood-ink ${
              vertical ? "w-full px-4" : "px-3"
            } ${active ? "" : "text-wood-muted hover:text-wood-ink"}`}
          >
            {item.label}
            {item.badge ? <PendingBadge count={item.badge} label={item.badgeLabel ?? String(item.badge)} /> : null}
          </Link>
        );
        // Stacked, each link sits in its own square box: the black line between options stays straight (the pill is round).
        return vertical ? (
          <div key={item.href} className="py-0.5">
            {link}
          </div>
        ) : (
          link
        );
      })}
    </nav>
  );
}
