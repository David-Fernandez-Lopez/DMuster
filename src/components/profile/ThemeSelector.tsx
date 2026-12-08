"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { updateTheme } from "@/app/(app)/profile/actions";
import {
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE,
  THEMES,
  type Theme,
} from "@/lib/theme";
import SegmentedControl from "@/components/ui/SegmentedControl";

const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Subscribes to OS color-scheme changes for `useSyncExternalStore`.
 *
 * @param {() => void} onChange - Callback invoked when the preference changes.
 * @returns {() => void} Unsubscribe function.
 */
function subscribeSystemTheme(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** Current OS color-scheme preference (client snapshot). */
function getSystemTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

/** Server snapshot: the OS preference is unknown until the client mounts. */
function getServerSystemTheme(): Theme {
  return "light";
}

/**
 * Settings row with a Light/Dark segmented control. The visual change is applied
 * client-side for an instant repaint: an effect stamps `data-theme` on <html>
 * and writes the `theme` cookie, which the root layout reads on the next SSR to
 * avoid a flash. In parallel it persists the choice to `User.theme` via the
 * `updateTheme` server action so it survives logout/login on a fresh device
 * (the layout seeds `data-theme` from the DB when the cookie is absent). When
 * the user has not chosen a theme (no cookie), the active segment reflects the
 * OS preference.
 *
 * @param {{ initialTheme: Theme | null }} props - Theme resolved on the server
 *   (cookie, else persisted `User.theme`), or null when following the OS.
 * @returns {JSX.Element} The theme selector row.
 */
export default function ThemeSelector({
  initialTheme,
}: {
  initialTheme: Theme | null;
}) {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<Theme | null>(initialTheme);
  const [error, setError] = useState<string | null>(null);
  const systemTheme = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemTheme,
    getServerSystemTheme,
  );
  const active = theme ?? systemTheme;

  // Apply the chosen theme to the DOM + cookie for an instant, flash-free
  // repaint — and undo both when the choice goes back to "follow the OS", which
  // is where a reverted selection lands if that is what it was before.
  useEffect(() => {
    if (!theme) {
      delete document.documentElement.dataset.theme;
      document.cookie = `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax`;
      return;
    }
    document.documentElement.dataset.theme = theme;
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`;
  }, [theme]);

  /**
   * Selects a theme: the repaint happens via the effect above, optimistically,
   * and the choice is persisted to the profile for cross-device durability.
   *
   * A failure puts the previous choice back. The optimistic repaint used to
   * stand whatever happened — and a rejected promise was not even caught, so a
   * dropped connection left the interface showing a theme the server had never
   * been told about, silently, until the next load undid it. Mirrors
   * `AvailabilityToggle`, which reverts on both the error result and the throw.
   *
   * @param {Theme} option - The theme the user tapped.
   * @returns {void}
   */
  function handleSelect(option: Theme): void {
    const previous = theme;
    setTheme(option);
    setError(null);
    void updateTheme(option)
      .then((result) => {
        if (result.error) {
          setTheme(previous);
          setError(result.error);
        }
      })
      .catch(() => {
        setTheme(previous);
        setError("profile.errors.updateFailed");
      });
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-ui font-semibold text-ink">{t("profile.theme.label")}</span>
      <SegmentedControl
        fill
        label={t("profile.theme.label")}
        value={active}
        onChange={(value) => handleSelect(value as (typeof THEMES)[number])}
        options={[...THEMES]
          .sort((a) => (a === "dark" ? -1 : 1))
          .map((option) => ({ value: option, label: t(`profile.theme.${option}`) }))}
      />

      {error ? (
        <p className="text-ui text-n" role="alert">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}
