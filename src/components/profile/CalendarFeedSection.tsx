"use client";

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { createCalendarFeed, regenerateCalendarFeed } from "@/app/(app)/profile/actions";
import { useCopyToClipboard } from "@/components/useCopyToClipboard";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Menu from "@/components/ui/Menu";
import { buttonClass } from "@/components/ui/buttonClass";

/**
 * The calendar card's body. Without a link it offers to generate one; with one the main action opens it in the calendar app
 * (`webcal://`), then «Copiar enlace» and a ⋯ whose "generate a new link" asks first, since it revokes the old one. The
 * address itself appears only when it must be copied by hand.
 *
 * @param {{ initialUrl: string | null }} props - The user's current feed URL, or null if none yet.
 * @returns {JSX.Element} The calendar-feed row.
 */
export default function CalendarFeedSection({ initialUrl }: { initialUrl: string | null }) {
  const { t } = useTranslation();
  const inputId = useId();
  const { copyState, inputRef, copy, reset: resetCopyState } = useCopyToClipboard();

  const [url, setUrl] = useState<string | null>(initialUrl);
  const [isPending, setIsPending] = useState(false);
  const [confirmingRegenerate, setConfirmingRegenerate] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  /**
   * Runs a create/regenerate action, then shows its URL or its error.
   *
   * @param {() => ReturnType<typeof createCalendarFeed>} action - The server action to run.
   */
  async function run(action: () => ReturnType<typeof createCalendarFeed>) {
    setIsPending(true);
    setErrorKey(null);
    try {
      const result = await action();
      if ("error" in result) {
        setErrorKey(result.error);
        return;
      }
      setUrl(result.url);
      setConfirmingRegenerate(false);
      resetCopyState();
    } catch {
      // A thrown action (network drop) must not fail silently.
      setErrorKey("profile.calendarFeed.errors.failed");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ui text-ink">{t("profile.calendarFeed.description")}</p>

      {url === null ? (
        <Button variant="primary" disabled={isPending} onClick={() => run(createCalendarFeed)} className="w-full">
          {t("profile.calendarFeed.generate")}
        </Button>
      ) : (
        <>
          <a href={url.replace(/^https?:\/\//, "webcal://")} className={`${buttonClass("primary")} w-full`}>
            {t("profile.calendarFeed.open")}
          </a>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => copy(url)} className="flex-1">
              {copyState === "copied" ? t("profile.calendarFeed.copied") : t("profile.calendarFeed.copy")}
            </Button>
            <Menu
              label={t("menu.feed")}
              items={[
                {
                  label: t("confirm.regenerateFeed.action"),
                  destructive: true,
                  onSelect: () => {
                    setErrorKey(null);
                    setConfirmingRegenerate(true);
                  },
                },
              ]}
              className="shrink-0"
            />
          </div>
          {/* The address is only shown when it has to be copied by hand; it stays mounted so it can be selected. */}
          <div className={copyState === "manual" ? "flex flex-col gap-1" : "sr-only"}>
            <label htmlFor={inputId} className="text-ui font-semibold text-ink">
              {t("profile.calendarFeed.urlLabel")}
            </label>
            <input
              id={inputId}
              ref={inputRef}
              readOnly
              tabIndex={copyState === "manual" ? 0 : -1}
              value={url}
              onFocus={(event) => event.currentTarget.select()}
              className="min-h-[44px] w-full min-w-0 rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui text-ink"
            />
            {copyState === "manual" ? (
              <p role="status" className="text-ui text-ink-muted">
                {t("profile.calendarFeed.copyManual")}
              </p>
            ) : null}
          </div>

          <details className="text-ui text-ink-muted">
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-brand">
              {t("profile.calendarFeed.howTo.title")}
            </summary>
            <p className="mb-2 text-ink">{t("profile.calendarFeed.secretHint")}</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>{t("profile.calendarFeed.howTo.google")}</li>
              <li>{t("profile.calendarFeed.howTo.apple")}</li>
              <li>{t("profile.calendarFeed.howTo.outlook")}</li>
            </ul>
          </details>
        </>
      )}

      <ConfirmDialog
        open={confirmingRegenerate}
        title={t("confirm.regenerateFeed.title")}
        impact={t("confirm.regenerateFeed.impact")}
        confirmLabel={t("confirm.regenerateFeed.action")}
        onConfirm={() => run(regenerateCalendarFeed)}
        onCancel={() => setConfirmingRegenerate(false)}
        pending={isPending}
        error={errorKey ? t(errorKey) : null}
      />

      {errorKey && !confirmingRegenerate ? (
        <p role="alert" className="text-ui text-n">
          {t(errorKey)}
        </p>
      ) : null}
    </div>
  );
}
