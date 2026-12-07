"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";

import Button from "./Button";
import Icon, { type IconName } from "./Icon";

/** One entry of a `Menu`. */
export interface MenuItem {
  label: string;
  /** Runs when the entry is chosen. The menu has already closed and given focus back to its trigger. */
  onSelect: () => void;
  icon?: IconName;
  /** A destructive entry goes last, after a separator, in red. */
  destructive?: boolean;
}

interface MenuProps {
  /** The trigger's accessible name, e.g. "Acciones de Vampiro". */
  label: string;
  items: MenuItem[];
  /** Layout utilities for the trigger (`shrink-0`…). */
  className?: string;
}

/**
 * Orders the entries as the menu shows them: the ordinary ones as given, then the destructive ones.
 *
 * @param {MenuItem[]} items - The entries in the order the caller wrote them.
 * @returns {{ regular: MenuItem[]; destructive: MenuItem[] }} The two groups.
 */
export function groupMenuItems(items: MenuItem[]): { regular: MenuItem[]; destructive: MenuItem[] } {
  return {
    regular: items.filter((item) => !item.destructive),
    destructive: items.filter((item) => item.destructive),
  };
}

/**
 * The ⋯ menu (RW-11): a 44 px icon trigger that opens and closes it and a list in the top layer (the Popover API), so no card's
 * `overflow` can clip it and a click outside closes it. Destructive entries are always last, apart behind a
 * separator and in red. Arrow keys, Home and End move between entries, Enter or Space chooses, Escape and
 * Tab close; on any close focus returns to the trigger, which is also where a `ConfirmDialog` opened by
 * the chosen entry gives it back.
 *
 * @param {MenuProps} props
 * @returns {JSX.Element}
 */
export default function Menu({ label, items, className }: MenuProps) {
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Whether the list was open when the trigger was pressed: the popover's light dismiss closes it on pointer-up,
  // before the trigger's `click`, so by then it always looks closed and a second press would reopen it.
  const wasOpenOnPress = useRef(false);
  const { regular, destructive } = groupMenuItems(items);

  /**
   * Shows the list under the trigger, right-aligned to it and flipped above when it would run off the
   * screen, then focuses its first entry.
   */
  function show() {
    const list = listRef.current;
    const trigger = triggerRef.current;
    if (!list || !trigger) {
      return;
    }
    list.showPopover();
    // The browser's own popover style pins it with `inset: 0`; start from a clean slate and place it by hand.
    list.style.inset = "auto";
    const rect = trigger.getBoundingClientRect();
    const below = rect.bottom + 4;
    const fitsBelow = below + list.offsetHeight <= window.innerHeight - 8;
    list.style.top = `${fitsBelow ? below : Math.max(8, rect.top - 4 - list.offsetHeight)}px`;
    list.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    list.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }

  /** Closes the list and puts focus back on the trigger. */
  function hide() {
    listRef.current?.hidePopover();
    triggerRef.current?.focus();
  }

  /**
   * Keyboard handling of the open list.
   *
   * @param {KeyboardEvent<HTMLDivElement>} event - The key press inside the list.
   */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const entries = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const current = entries.indexOf(document.activeElement as HTMLElement);
    const move = (index: number) => entries[(index + entries.length) % entries.length]?.focus();

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(current + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        move(current - 1);
        break;
      case "Home":
        event.preventDefault();
        move(0);
        break;
      case "End":
        event.preventDefault();
        move(entries.length - 1);
        break;
      case "Escape":
        // Closes this menu only: a modal under it (the day, the filters) must stay open.
        event.stopPropagation();
        event.preventDefault();
        hide();
        break;
      case "Tab":
        event.preventDefault();
        hide();
        break;
    }
  }

  /**
   * One entry's button.
   *
   * @param {MenuItem} item - The entry.
   * @returns {JSX.Element} The menu item.
   */
  function renderItem(item: MenuItem) {
    return (
      <button
        key={item.label}
        type="button"
        role="menuitem"
        tabIndex={-1}
        onClick={() => {
          hide();
          item.onSelect();
        }}
        className={`flex min-h-[44px] w-full items-center gap-2 rounded-[var(--radius-control)] px-3 text-left text-ui font-medium hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-none ${
          item.destructive ? "text-n" : "text-ink"
        }`}
      >
        {item.icon ? <Icon name={item.icon} className="h-4 w-4" /> : null}
        {item.label}
      </button>
    );
  }

  return (
    <>
      <Button
        ref={triggerRef}
        variant="icon"
        icon="ellipsis"
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={listId}
        onPointerDown={() => {
          wasOpenOnPress.current = listRef.current?.matches(":popover-open") ?? false;
        }}
        onClick={() => {
          if (wasOpenOnPress.current) {
            wasOpenOnPress.current = false;
            hide();
            return;
          }
          show();
        }}
        className={className}
      />
      <div
        ref={listRef}
        id={listId}
        popover="auto"
        role="menu"
        aria-label={label}
        onToggle={(event) => setOpen(event.currentTarget.matches(":popover-open"))}
        onKeyDown={handleKeyDown}
        className="fixed m-0 min-w-[12rem] rounded-[var(--radius-card)] border border-border bg-bg-elevated p-1 text-ink [font-variant:normal]"
      >
        {regular.map(renderItem)}
        {regular.length > 0 && destructive.length > 0 ? (
          <div role="separator" className="mx-2 my-1 border-t-[1px] border-border" />
        ) : null}
        {destructive.map(renderItem)}
      </div>
    </>
  );
}
