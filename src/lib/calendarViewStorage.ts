/**
 * The calendar's Lista / Mes choice (RW-20), kept in `localStorage` and exposed as a `useSyncExternalStore` source. A phone
 * and a wide screen each remember their own, so choosing the month on a desktop leaves the phone on its list. With no choice
 * the screen decides: the list on a phone, the month from `md`. Storage is best-effort.
 */

/** The two ways of seeing the calendar. */
export type CalendarViewName = "list" | "month";

/** Tailwind's `md`. */
const WIDE = "(min-width: 48rem)";

const listeners = new Set<() => void>();

/** The key of the current screen size's choice. */
function storageKey(wide: boolean): string {
  return `dmuster.calendarView.${wide ? "wide" : "narrow"}`;
}

/**
 * Subscribes to the choice and to the screen crossing `md`.
 *
 * @param {() => void} callback - Called on any change.
 * @returns {() => void} Unsubscribes.
 */
export function subscribeCalendarView(callback: () => void): () => void {
  listeners.add(callback);
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    media.removeEventListener("change", callback);
    window.removeEventListener("storage", callback);
  };
}

/**
 * The view to show on this screen: the stored one, else the width's default.
 *
 * @returns {CalendarViewName}
 */
export function getCalendarViewSnapshot(): CalendarViewName {
  const wide = window.matchMedia(WIDE).matches;
  try {
    const stored = window.localStorage.getItem(storageKey(wide));
    if (stored === "list" || stored === "month") return stored;
  } catch {
    // Unavailable storage: fall through to the default.
  }
  return wide ? "month" : "list";
}

/**
 * On the server nobody knows yet: both views are rendered and CSS picks one.
 *
 * @returns {null}
 */
export function getServerCalendarViewSnapshot(): null {
  return null;
}

/**
 * Remembers the choice.
 *
 * @param {CalendarViewName} view - The chosen view.
 */
export function writeCalendarView(view: CalendarViewName): void {
  try {
    window.localStorage.setItem(storageKey(window.matchMedia(WIDE).matches), view);
  } catch {
    // Best-effort.
  }
  for (const listener of listeners) listener();
}
