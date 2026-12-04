"use client";

import { useActionState, useState } from "react";
import { useTranslation } from "react-i18next";

import { changePassword } from "@/app/(app)/profile/actions";
import type { ProfileActionState } from "@/lib/validation/profile";
import Button from "@/components/ui/Button";

const INITIAL_STATE: ProfileActionState = {};

/**
 * Settings row for changing the account password, collapsed until asked for.
 *
 * The application had no way to change a password at all before this: the only
 * route to one was an `UPDATE` run by hand against the database, which also
 * left every live session untouched. Submitting here replaces the password and
 * ends every session the account holds, so the form warns that signing in again
 * is part of the flow rather than something going wrong.
 *
 * @returns {JSX.Element} The password change row.
 */
export default function ChangePasswordForm() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(changePassword, INITIAL_STATE);

  const fields = [
    { name: "currentPassword", labelKey: "profile.password.current", autoComplete: "current-password" },
    { name: "newPassword", labelKey: "profile.password.new", autoComplete: "new-password" },
    { name: "confirmPassword", labelKey: "profile.password.confirm", autoComplete: "new-password" },
  ];

  return (
    <div className="py-3">
      <div className="flex items-center justify-between gap-4">
        <span className="font-medium text-ink">{t("profile.password.label")}</span>
        {open ? null : (
          <Button
            variant="secondary"
            onClick={() => setOpen(true)}
            className="shrink-0"
          >
            {t("profile.password.change")}
          </Button>
        )}
      </div>

      {open ? (
        <form action={formAction} className="mt-3 flex flex-col gap-3">
          <p className="text-ui text-ink-muted">{t("profile.password.hint")}</p>

          {fields.map((field) => (
            <label key={field.name} className="flex flex-col gap-1">
              <span className="text-ui font-medium text-ink">{t(field.labelKey)}</span>
              <input
                type="password"
                name={field.name}
                autoComplete={field.autoComplete}
                required
                className="min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg-elevated px-3 text-ink"
              />
              {state.fieldErrors?.[field.name] ? (
                <span className="text-ui text-n" role="alert">
                  {t(state.fieldErrors[field.name])}
                </span>
              ) : null}
            </label>
          ))}

          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              type="submit"
              disabled={isPending}
            >
              {isPending ? t("common.loading") : t("profile.password.submit")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              {t("common.cancel")}
            </Button>
          </div>

          {state.error ? (
            <p
              className="rounded-[var(--radius-control)] bg-n-soft px-3 py-2 text-ui text-n"
              role="alert"
            >
              {t(state.error)}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
