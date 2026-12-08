"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { updateColorVision } from "@/app/(app)/profile/actions";
import { COLOR_VISIONS, isColorVision, type ColorVision } from "@/lib/colorVision";
import { COLOR_VISION_SAMPLES } from "@/lib/colorVisionSamples";

/** The radio's value for "regular colours" (no palette). */
const OFF = "off";

/**
 * Radio rows for the colour-blind palette, each with a sample of its five state colours (RW-26): off, or the vision
 * type it is tuned for (protanopia, deuteranopia, tritanopia, or "all" when the
 * user does not know). The repaint is optimistic: an effect stamps (or removes)
 * `data-color-vision` on <html>, and the choice is persisted to
 * `User.colorVision` via the `updateColorVision` server action; a failure puts
 * the previous value back and shows the error. Mirrors `HorizonSelector`.
 *
 * @param {{ initialValue: ColorVision | null }} props - The persisted preference.
 * @returns {JSX.Element} The colour-vision row.
 */
export default function ColorVisionSelector({
  initialValue,
}: {
  initialValue: ColorVision | null;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState<ColorVision | null>(initialValue);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (value) {
      document.documentElement.dataset.colorVision = value;
    } else {
      delete document.documentElement.dataset.colorVision;
    }
  }, [value]);

  /**
   * Applies a pick: repaints at once, persists, and reverts on failure.
   *
   * @param {string} raw - The radio value the user picked.
   * @returns {void}
   */
  function handleChange(raw: string): void {
    const next = isColorVision(raw) ? raw : null;
    const previous = value;
    setValue(next);
    setError(null);
    void updateColorVision(next)
      .then((result) => {
        if (result.error) {
          setValue(previous);
          setError(result.error);
        }
      })
      .catch(() => {
        setValue(previous);
        setError("profile.errors.updateFailed");
      });
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 text-ui font-semibold text-ink">{t("profile.colorVision.label")}</legend>
      {([OFF, ...COLOR_VISIONS] as const).map((option) => {
        const checked = (value ?? OFF) === option;
        return (
          <label
            key={option}
            className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border px-3 ${
              checked ? "border-brand bg-brand-soft" : "border-border bg-bg"
            }`}
          >
            <input
              type="radio"
              name="colorVision"
              value={option}
              checked={checked}
              onChange={() => handleChange(option)}
              className="h-4 w-4 shrink-0 accent-[var(--color-brand)]"
            />
            <span className="min-w-0 flex-1 text-ui text-ink">{t(`profile.colorVision.${option}`)}</span>
            <span aria-hidden="true" className="flex shrink-0 gap-0.5">
              {COLOR_VISION_SAMPLES[option].map((color, index) => (
                <span key={index} data-swatch className="h-4 w-4 rounded-[var(--radius-cell)]" style={{ backgroundColor: color }} />
              ))}
            </span>
          </label>
        );
      })}

      {error ? (
        <p className="text-ui text-n" role="alert">
          {t(error)}
        </p>
      ) : null}
    </fieldset>
  );
}
