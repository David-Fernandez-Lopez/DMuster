"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import Button from "../Button";
import { ToastController, type ToastSnapshot } from "./toastController";

/** Used outside a provider (a component rendered on its own): never on screen, so it simply does nothing visible. */
const FALLBACK = new ToastController();

const ToastContext = createContext<ToastController | null>(null);

/**
 * The toast controller, to `show` an Undo notice or `hide` a row while its deletion waits.
 *
 * @returns {ToastController} The app's controller.
 */
export function useToast(): ToastController {
  return useContext(ToastContext) ?? FALLBACK;
}

/**
 * The ids hidden while a deferred deletion waits for its toast to end.
 *
 * @returns {ReadonlySet<string>} The hidden ids; a new set whenever they change.
 */
export function useHiddenIds(): ReadonlySet<string> {
  const controller = useToast();
  return useSyncExternalStore(controller.subscribe, () => controller.getSnapshot().hiddenIds, () => EMPTY);
}

const EMPTY: ReadonlySet<string> = new Set();

/**
 * Mounts the app's single toast (RW-12): a polite `role="status"` region that is always in the document, so a
 * screen reader announces each notice when it appears, with the message and, when the action can be taken back,
 * «Deshacer». It lives above the routes, so a countdown survives navigation; leaving the page (`pagehide`) ends the
 * toast at once so a deferred action still commits. The countdown pauses on hover, on focus and while the tab is hidden.
 *
 * @param {{ children: ReactNode }} props
 * @returns {JSX.Element}
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [controller] = useState(() => new ToastController());

  useEffect(() => {
    const leave = () => controller.flush();
    const visibility = () => (document.hidden ? controller.pause("hidden") : controller.resume("hidden"));
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [controller]);

  return (
    <ToastContext.Provider value={controller}>
      {children}
      <ToastViewport controller={controller} />
    </ToastContext.Provider>
  );
}

/**
 * The bottom-centre region that shows the current toast.
 *
 * @param {{ controller: ToastController }} props
 * @returns {JSX.Element}
 */
function ToastViewport({ controller }: { controller: ToastController }) {
  const { t } = useTranslation();
  const snapshot: ToastSnapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const toast = snapshot.toast;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[20] flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      {toast ? (
        <div
          key={toast.id}
          className="dm-toast pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-3 pl-4 text-ui text-ink shadow-lg"
          onMouseEnter={() => controller.pause("hover")}
          onMouseLeave={() => controller.resume("hover")}
          onFocus={() => controller.pause("focus")}
          onBlur={() => controller.resume("focus")}
        >
          <p className={`min-w-0 flex-1 ${toast.tone === "error" ? "text-n" : ""}`}>{toast.message}</p>
          {toast.canUndo ? (
            <Button variant="secondary" onClick={() => void controller.undo()} className="shrink-0">
              {t("toast.undo")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
