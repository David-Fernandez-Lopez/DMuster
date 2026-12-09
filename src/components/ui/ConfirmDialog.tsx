"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import Button from "./Button";

interface ConfirmDialogProps {
  /** Whether the dialog is showing. It mounts when true and goes away when false. */
  open: boolean;
  /** The question the dialog asks, e.g. "¿Quitar a Ana de Vampiro?". */
  title: string;
  /** One line with the real impact of saying yes. */
  impact: string;
  /** The action's own name on the confirming button, e.g. "Quitar jugador". */
  confirmLabel: string;
  /** Runs when the confirming button is pressed. */
  onConfirm: () => void;
  /** Runs on Cancel and on Escape. Ignored while `pending`. */
  onCancel: () => void;
  /** Disables both buttons and shows "loading" on the confirming one while the action runs. */
  pending?: boolean;
  /** A translated reason the action failed; the dialog stays open to show it. */
  error?: string | null;
  /** Extra body between the impact line and the buttons: a select, a checklist, a form. */
  children?: ReactNode;
  /** Keeps the confirming button off until the body is valid. */
  confirmDisabled?: boolean;
  /** `primary` for a consequential question that destroys nothing (a change of role). */
  tone?: "danger" | "primary";
}

/** What Tab can land on inside the dialog. */
const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

/**
 * Keeps Tab inside the dialog: a native modal dialog makes the page inert, but Chromium still lets Tab leave
 * through the browser's own controls, so the focus is wrapped by hand from the last control to the first and
 * back with Shift+Tab.
 *
 * @param {KeyboardEvent} event - The Tab key press.
 * @param {HTMLDialogElement | null} dialog - The open dialog.
 */
function trapTab(event: { shiftKey: boolean; preventDefault: () => void }, dialog: HTMLDialogElement | null) {
  const controls = [...(dialog?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
  if (controls.length === 0) {
    return;
  }
  const first = controls[0];
  const last = controls[controls.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !dialog?.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !dialog?.contains(active))) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * The only way to confirm a destructive (or, with `tone="primary"`, a consequential) action (RW-11): a native `<dialog>` opened with `showModal()`, so
 * the rest of the page is inert and focus cannot leave it. A question for a title, one line with the real
 * impact, Cancel and the action in `dangerSolid`.
 *
 * Focus starts on Cancel (the safe choice) and returns to whatever had it when the dialog opened (for an
 * action picked from a ⋯ menu, the menu's trigger). Escape cancels, unless the action is running, and is
 * stopped here so a modal underneath (the day, the filters) does not also close. There is no click-away:
 * a destructive question is answered, not dismissed by accident.
 *
 * @param {ConfirmDialogProps} props
 * @returns {JSX.Element | null} The dialog, or nothing while closed.
 */
export default function ConfirmDialog({
  open,
  title,
  impact,
  confirmLabel,
  onConfirm,
  onCancel,
  pending = false,
  error = null,
  children,
  confirmDisabled = false,
  tone = "danger",
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const impactId = useId();

  // Open modally, put focus on Cancel and give it back on the way out. Depends on `open` alone: the
  // parent re-renders as the action runs and must not snatch focus again.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) {
      return;
    }
    const previouslyFocused = document.activeElement as HTMLElement | null;
    if (!dialog.open) {
      dialog.showModal();
    }
    cancelRef.current?.focus();

    return () => {
      if (dialog.open) {
        dialog.close();
      }
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={impactId}
      onCancel={(event) => {
        // The native Escape: never let the browser close it by itself, the owner decides.
        event.preventDefault();
        if (!pending) {
          onCancel();
        }
      }}
      onClose={() => {
        // Chromium lets a second Escape close a modal dialog whose `cancel` was prevented: keep the owner's
        // state in step instead of leaving it "open" over a dialog that is gone.
        if (open && !pending) {
          onCancel();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
        }
        if (event.key === "Tab") {
          trapTab(event, dialogRef.current);
        }
      }}
      onClick={(event) => event.stopPropagation()}
      className="m-auto max-h-[85vh] w-[min(92vw,28rem)] overflow-y-auto rounded-[var(--radius-card)] border border-border bg-bg-elevated p-5 text-ink [font-variant:normal] backdrop:bg-black/60"
    >
      <h2 id={titleId} className="font-display text-card font-semibold text-ink">
        {title}
      </h2>
      <p id={impactId} className="mt-2 text-ui text-ink-muted">
        {impact}
      </p>

      {children ? <div className="mt-4 flex flex-col gap-3">{children}</div> : null}

      {error ? (
        <p role="alert" className="mt-3 text-ui text-n">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={pending}>
          {t("common.cancel")}
        </Button>
        <Button variant={tone === "danger" ? "dangerSolid" : "primary"} onClick={onConfirm} disabled={pending || confirmDisabled}>
          {pending ? t("common.loading") : confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
