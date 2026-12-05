"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

/**
 * The state every destructive action shares (RW-11): whether its `ConfirmDialog` is open, whether the
 * request is running and, if it failed, the translated reason. `run` sends the request, keeps the dialog
 * open with the reason on failure and, on success, closes it and refreshes the server-rendered page.
 *
 * @param {string} unknownErrorKey - The i18n key shown when the response carries no error of its own.
 * @returns The dialog state and its actions.
 */
export function useConfirmAction(unknownErrorKey: string) {
  const { t } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Opens the dialog with no leftover error. */
  function openDialog() {
    setError(null);
    setOpen(true);
  }

  /** Closes the dialog (a no-op while the request runs). */
  function close() {
    if (!pending) {
      setOpen(false);
    }
  }

  /**
   * Runs the request behind the confirming button.
   *
   * @param {() => Promise<Response>} request - Sends the request.
   * @param {() => void} [onSuccess] - Runs after a good response, before the refresh.
   */
  async function run(request: () => Promise<Response>, onSuccess?: () => void) {
    setPending(true);
    setError(null);
    try {
      const response = await request();
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(String(t(body?.error ?? unknownErrorKey, body?.params)));
        return;
      }
      setOpen(false);
      onSuccess?.();
      router.refresh();
    } catch {
      setError(t(unknownErrorKey));
    } finally {
      setPending(false);
    }
  }

  return { open, pending, error, openDialog, close, run, setError };
}
