"use client";

import { useActionState, useState } from "react";
import { useTranslation } from "react-i18next";

import { acceptInvitation } from "@/app/(auth)/actions";
import AuthAlert from "@/components/auth/AuthAlert";
import AuthField from "@/components/auth/AuthField";
import SubmitButton from "@/components/auth/SubmitButton";
import { PASSWORD_MIN_LENGTH, type AuthFormState } from "@/lib/validation/auth";

const INITIAL_STATE: AuthFormState = {};

interface AcceptInviteFormProps {
  /** Raw token from the `/invite/[token]` URL, carried as a hidden field. */
  token: string;
  /** The invitation's fixed email, shown read-only and never submitted. */
  email: string;
  /** Whether accepting also joins a campaign, and as a player. */
  joins: boolean;
  asPlayer: boolean;
}

/**
 * Invitation accept form: same fields as registration minus a writable
 * email — the email is fixed by the invitation and rendered read-only.
 * Submits the `acceptInvitation` server action via `useActionState`, which
 * creates the account (using the token's own email) and signs it in.
 *
 * @param {AcceptInviteFormProps} props - The invitation's token and fixed email.
 * @returns {JSX.Element} The accept form.
 */
export default function AcceptInviteForm({ token, email, joins, asPlayer }: AcceptInviteFormProps) {
  const { t } = useTranslation();
  const [state, formAction, isPending] = useActionState(acceptInvitation, INITIAL_STATE);

  const [name, setName] = useState("");

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />

      <AuthField
        id="name"
        name="name"
        type="text"
        label={t("invitations.accept.nameLabel")}
        hint={t("invitations.accept.nameHint")}
        autoComplete="name"
        required
        value={name}
        onChange={setName}
        errorKey={state.fieldErrors?.name}
      />
      <AuthField
        id="email"
        name="emailDisplay"
        type="email"
        label={t("invitations.accept.emailLabel")}
        defaultValue={email}
        readOnly
      />
      <AuthField
        id="password"
        name="password"
        type="password"
        label={t("invitations.accept.passwordLabel")}
        hint={t("auth.passwordHint", { count: PASSWORD_MIN_LENGTH })}
        autoComplete="new-password"
        required
        errorKey={state.fieldErrors?.password}
      />
      <AuthField
        id="confirmPassword"
        name="confirmPassword"
        type="password"
        label={t("invitations.accept.confirmPasswordLabel")}
        autoComplete="new-password"
        required
        errorKey={state.fieldErrors?.confirmPassword}
      />

      {state.error ? (
        <AuthAlert>{t(state.error)}</AuthAlert>
      ) : null}

      <SubmitButton
        label={t(joins ? "invitations.accept.join" : "invitations.accept.submit")}
        pendingLabel={t("common.loading")}
        isPending={isPending}
      />
      {asPlayer ? <p className="text-center text-help text-ink-muted">{t("invitations.accept.characterLater")}</p> : null}
    </form>
  );
}
