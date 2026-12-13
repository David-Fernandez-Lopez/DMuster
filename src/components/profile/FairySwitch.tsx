"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { updateFairy } from "@/app/(app)/profile/actions";
import Switch from "@/components/ui/Switch";

/**
 * The «Hada acompañante» switch of Perfil → Preferencias (FA-01). Optimistic like `ColorVisionSelector`: it flips at once,
 * persists to `User.fairyEnabled` through `updateFairy` (which revalidates the layout, so the fairy comes or goes) and puts
 * the previous value back, with the error, on failure.
 *
 * @param {{ initialValue: boolean }} props - The persisted preference.
 * @returns {JSX.Element}
 */
export default function FairySwitch({ initialValue }: { initialValue: boolean }) {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  /**
   * Applies a flip: shows it at once, persists, and reverts on failure.
   *
   * @param {boolean} next - The new value.
   * @returns {void}
   */
  function handleChange(next: boolean): void {
    const previous = enabled;
    setEnabled(next);
    setError(null);
    void updateFairy(next)
      .then((result) => {
        if (result.error) {
          setEnabled(previous);
          setError(result.error);
        }
      })
      .catch(() => {
        setEnabled(previous);
        setError("profile.errors.updateFailed");
      });
  }

  return (
    <div className="flex flex-col gap-1">
      <Switch
        name="fairyEnabled"
        checked={enabled}
        onChange={(event) => handleChange(event.target.checked)}
        label={t("profile.fairy.label")}
        hint={t("profile.fairy.hint")}
      />
      {error ? (
        <p role="alert" className="text-ui text-n">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}
