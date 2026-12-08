"use client";

import { useTranslation } from "react-i18next";

import { campaignColor, PICKER_SLOT_COUNT } from "@/lib/campaignColor";
import Icon from "@/components/ui/Icon";

interface ColorSlotPickerProps {
  /** Form field name the chosen slot is submitted under. */
  name: string;
  /** The chosen slot. */
  value: number;
  onChange: (slot: number) => void;
  /** Slots held by other campaigns, with the tag of the holder. */
  used: Record<number, string>;
  /** i18n key of the field's error, if any. */
  errorKey?: string;
}

/**
 * Swatch picker for a campaign's colour. A native radio group, so the keyboard and screen readers work for free; the swatches
 * other campaigns hold are dimmed and disabled, with the holder's tag on them. The chosen slot is always offered, even beyond
 * the usual range.
 *
 * @param {ColorSlotPickerProps} props
 * @returns {JSX.Element}
 */
export default function ColorSlotPicker({ name, value, onChange, used, errorKey }: ColorSlotPickerProps) {
  const { t } = useTranslation();
  const slots = Array.from(new Set([...Array.from({ length: PICKER_SLOT_COUNT }, (_, slot) => slot), value])).sort(
    (a, b) => a - b,
  );

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-ui font-medium text-ink">{t("campaigns.form.color")}</legend>
      <div className="flex flex-wrap gap-2.5">
        {slots.map((slot) => {
          const holder = used[slot];
          const taken = holder !== undefined;
          const selected = value === slot;
          const label = taken
            ? t("campaigns.form.colorTaken", { tag: holder })
            : t("campaigns.form.colorOption", { number: slot + 1 });
          return (
            <label
              key={slot}
              title={taken ? label : undefined}
              className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                taken ? "cursor-not-allowed" : "cursor-pointer"
              } ${selected ? "outline-2 outline-offset-2 outline-ink" : ""} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand`}
            >
              <span
                aria-hidden="true"
                style={{ background: campaignColor(slot) }}
                className={`absolute inset-0 rounded-full ${taken ? "opacity-40" : ""}`}
              />
              <input
                type="radio"
                name={name}
                value={slot}
                checked={selected}
                disabled={taken}
                onChange={() => onChange(slot)}
                className="sr-only"
                aria-label={label}
              />
              {selected ? <Icon name="check" className="relative h-5 w-5 text-bg-elevated" /> : null}
              {taken ? (
                <span aria-hidden="true" className="relative text-label font-extrabold uppercase text-ink">
                  {holder}
                </span>
              ) : null}
            </label>
          );
        })}
      </div>
      {errorKey ? (
        <p className="text-ui text-n" role="alert">
          {t(errorKey)}
        </p>
      ) : null}
      <p className="text-help text-ink-muted">{t("campaigns.form.colorHelp")}</p>
    </fieldset>
  );
}
