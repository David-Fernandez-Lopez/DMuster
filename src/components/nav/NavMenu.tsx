"use client";

import { useEffect, useId, useRef, useState } from "react";

import MenuToggleIcon from "@/components/nav/MenuToggleIcon";
import NavLinks, { type NavLinkItem } from "@/components/nav/NavLinks";
import PendingBadge from "@/components/nav/PendingBadge";
import Wood from "@/components/ui/Wood";
import { useReturnFocus } from "@/lib/useReturnFocus";

interface NavMenuProps {
  /** The destinations shown in the bar from `xl`; the panel only repeats them below it. */
  primaryItems: NavLinkItem[];
  /** The destinations that only live in this menu (Estadísticas, Gestionar festivos for a DM, Perfil). */
  menuItems: NavLinkItem[];
  /** The logout server action, reused inside the dropdown panel. */
  logout: () => void | Promise<void>;
  /** Days waiting for an answer: the counter on the button below `xl` (from there it is on the link). */
  pending: number;
  /** Translated labels for the toggle (`open`/`close`), the counter's words and the logout button. */
  labels: { open: string; close: string; logout: string; pending: string };
}

/**
 * The ☰ button and its wooden dropdown panel (RW-14), at every width. Below `xl` it holds every destination and its button carries
 * the pending counter, in its name too («Abrir menú, 12 días por responder»); from `xl` the five main destinations sit in the bar, so the
 * panel holds only the rest (Estadísticas, Festivos, Perfil, logout) and the button has no counter. Its glyph turns with the rune
 * cycle (`MenuToggleIcon`). A black line separates the options and logout is in red. Closing is wired for Escape, an outside click and tapping a destination; focus moves into the panel on
 * open and back to the button on close.
 *
 * @param {NavMenuProps} props
 * @returns {JSX.Element} The hamburger menu.
 */
export default function NavMenu({ primaryItems, menuItems, logout, pending, labels }: NavMenuProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape or on a click outside the menu; only while open.
  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    function handlePointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  // Move focus into the panel on open and restore it on close.
  // From `xl` the first group is `display: none`: skip what is not rendered (no offsetParent).
  useReturnFocus(open, () =>
    Array.from(panelRef.current?.querySelectorAll<HTMLElement>("a, button") ?? []).find((element) => element.offsetParent !== null),
  );

  return (
    <div ref={rootRef} className="relative ml-auto">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="relative flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] text-wood-ink transition-colors hover:bg-wood-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wood-ink"
      >
        <MenuToggleIcon open={open} />
        {/* The name comes from the content, so the counter's words leave it where the counter is not shown (`xl`). */}
        <span className="sr-only">
          {open ? labels.close : labels.open}
          {!open && pending > 0 ? <span className="xl:hidden">, {labels.pending}</span> : null}
        </span>
        {!open ? (
          <span aria-hidden="true" className="absolute -right-1 -top-1 xl:hidden">
            <PendingBadge count={pending} label="" />
          </span>
        ) : null}
      </button>

      {open ? (
        <Wood
          ref={panelRef}
          id={panelId}
          className="absolute right-0 top-full z-20 mt-2 w-60 origin-top-right p-2 shadow-lg"
        >
          {/* `divide-y` here: a bare top or bottom border class would also paint a state colour (see borderSides.test.ts). */}
          <div className="divide-y divide-black/60">
            <div className="xl:hidden">
              <NavLinks
                items={primaryItems}
                orientation="vertical"
                onNavigate={() => {
                  setOpen(false);
                  buttonRef.current?.focus();
                }}
              />
            </div>
            <div>
              <NavLinks
                items={menuItems}
                orientation="vertical"
                onNavigate={() => {
                  setOpen(false);
                  buttonRef.current?.focus();
                }}
              />
            </div>
            <form action={logout} className="pt-0.5">
              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center rounded-full px-4 text-ui font-semibold dm-wood-danger transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wood-ink"
              >
                {labels.logout}
              </button>
            </form>
          </div>
        </Wood>
      ) : null}
    </div>
  );
}
