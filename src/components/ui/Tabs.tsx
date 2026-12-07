"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export interface TabItem {
  href: string;
  label: string;
  /** Active only on this exact path (default: also on the paths below it). */
  exact?: boolean;
  /** A count or short mark after the label. */
  badge?: string | number;
}

interface TabsProps {
  /** The `<nav>`'s accessible name. */
  label: string;
  items: TabItem[];
  /** Query parameters to carry from the current URL to every tab (the statistics' `?period=`). */
  preserveParams?: string[];
}

/**
 * Tabs that are routes (RW-13): a `<nav>` of real links, the current one underlined and marked `aria-current="page"`, scrolling
 * sideways on a phone with the current tab kept in view. `preserveParams` carries chosen query parameters from tab to tab.
 * Reads `useSearchParams`, so a page that renders it sits under a `<Suspense>`.
 *
 * @param {TabsProps} props
 * @returns {JSX.Element}
 */
export default function Tabs({ label, items, preserveParams = [] }: TabsProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const activeRef = useRef<HTMLAnchorElement>(null);

  const carried = new URLSearchParams();
  for (const name of preserveParams) {
    const value = params.get(name);
    if (value) carried.set(name, value);
  }
  const query = carried.size > 0 ? `?${carried.toString()}` : "";

  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ inline: "center", block: "nearest" });
  }, [pathname]);

  return (
    <nav aria-label={label} className="mb-4 overflow-x-auto overflow-y-hidden border-b-[1px] border-border">
      <ul className="flex min-w-max gap-1">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                ref={active ? activeRef : undefined}
                href={`${item.href}${query}`}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center gap-1.5 border-b-2 px-4 text-ui focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
                  active
                    ? "border-brand font-semibold text-ground-ink"
                    : "dm-tab-idle border-transparent hover:text-ground-ink"
                }`}
              >
                {item.label}
                {item.badge !== undefined ? (
                  <span className="rounded-full bg-brand-soft px-1.5 text-label font-bold text-brand">{item.badge}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
