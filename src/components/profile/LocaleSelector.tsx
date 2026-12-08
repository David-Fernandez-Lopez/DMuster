"use client";

import { useActionState } from "react";
import { useTranslation } from "react-i18next";

import { updateLocale } from "@/app/(app)/profile/actions";
import { LOCALES } from "@/i18n/settings";
import type { ProfileActionState } from "@/lib/validation/profile";
import SegmentedControl from "@/components/ui/SegmentedControl";

const INITIAL_STATE: ProfileActionState = {};

/**
 * Settings row with an ES/EN segmented control. Submits the chosen locale to
 * the `updateLocale` server action, which persists it and revalidates the
 * layout — flipping the whole UI language (and this control's active segment,
 * driven by the i18n instance) in the same roundtrip.
 *
 * @returns {JSX.Element} The language selector row.
 */
export default function LocaleSelector() {
  const { t, i18n } = useTranslation();
  const [state, formAction, isPending] = useActionState(
    updateLocale,
    INITIAL_STATE,
  );
  const active = i18n.resolvedLanguage ?? i18n.language;

  return (
    <div className="flex flex-col gap-1">
      <span className="text-ui font-semibold text-ink">{t("profile.language.label")}</span>
      <form action={formAction}>
        <SegmentedControl
          fill
          label={t("profile.language.label")}
          name="locale"
          value={active}
          disabled={isPending}
          options={LOCALES.map((locale) => ({ value: locale, label: t(`profile.language.${locale}`) }))}
        />
      </form>

      {state.error ? (
        <p className="text-ui text-n" role="alert">
          {t(state.error)}
        </p>
      ) : null}
    </div>
  );
}
