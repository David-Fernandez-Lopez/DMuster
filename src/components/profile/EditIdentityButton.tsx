"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { updateIdentity } from "@/app/(app)/profile/actions";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Panel from "@/components/ui/Panel";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { avatarInitials } from "@/lib/avatarInitials";
import { NAME_MAX_LENGTH } from "@/lib/validation/auth";

const INPUT =
  "min-h-[44px] w-full rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui text-ink aria-[invalid=true]:border-[color:var(--color-n)]";

interface EditIdentityButtonProps {
  /** The current display name. */
  name: string;
  /** The chosen initials, or `null` when the avatar uses the name's first letter. */
  initials: string | null;
}

/**
 * The pencil of the profile header (RW-32): opens a panel to change the display name and the avatar's one or two letters, with
 * the avatar drawn as you type. A refused value shows under its field; saving closes the panel, says so and refreshes, so the
 * navigation, lists and avatars take the new values without a manual reload.
 *
 * @param {EditIdentityButtonProps} props
 * @returns {JSX.Element}
 */
export default function EditIdentityButton({ name: currentName, initials: currentInitials }: EditIdentityButtonProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(currentName);
  const [initials, setInitials] = useState(currentInitials ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  /** Opens the panel with what is saved, so cancelling and reopening starts clean. */
  function openPanel() {
    setName(currentName);
    setInitials(currentInitials ?? "");
    setErrors({});
    setFormError(null);
    setOpen(true);
  }

  /** Sends the new values; closes on success, shows the reason under the field or in the panel otherwise. */
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrors({});
    setFormError(null);
    try {
      const result = await updateIdentity({ name, initials });
      if (result.fieldErrors) {
        setErrors(result.fieldErrors);
      } else if (result.error) {
        setFormError(result.error);
      } else {
        setOpen(false);
        toast.show({ message: t("profile.identity.saved") });
        router.refresh();
      }
    } catch (error) {
      console.error("[PROFILE/IDENTITY] The request failed:", error);
      setFormError("profile.errors.unknown");
    } finally {
      setPending(false);
    }
  }

  const preview = initials.trim().length > 0 && /^\p{L}{1,2}$/u.test(initials.trim()) ? initials.trim() : null;

  return (
    <>
      <Button variant="icon" icon="pencil" label={t("profile.identity.edit")} onClick={openPanel} className="shrink-0" />
      {open ? (
        <Panel title={t("profile.identity.title")} onClose={() => setOpen(false)}>
          <form onSubmit={save} className="flex flex-col gap-4" noValidate>
            <div className="flex justify-center">
              <Avatar name={name} initials={preview} size="lg" />
            </div>
            <div>
              <label htmlFor={`${id}-name`} className="mb-1 block text-ui font-semibold text-ink">
                {t("profile.identity.name")}
              </label>
              <input
                id={`${id}-name`}
                type="text"
                value={name}
                maxLength={NAME_MAX_LENGTH}
                autoComplete="name"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? `${id}-name-error` : undefined}
                onChange={(event) => setName(event.target.value)}
                className={INPUT}
              />
              {errors.name ? (
                <p id={`${id}-name-error`} role="alert" className="mt-1 text-help text-n">
                  {t(errors.name)}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor={`${id}-initials`} className="mb-1 block text-ui font-semibold text-ink">
                {t("profile.identity.initials")}
              </label>
              <input
                id={`${id}-initials`}
                type="text"
                value={initials}
                maxLength={2}
                placeholder={avatarInitials(name, null)}
                autoComplete="off"
                aria-invalid={errors.initials ? true : undefined}
                aria-describedby={`${id}-initials-help${errors.initials ? ` ${id}-initials-error` : ""}`}
                onChange={(event) => setInitials(event.target.value)}
                className={`${INPUT} w-24 text-center uppercase`}
              />
              <p id={`${id}-initials-help`} className="mt-1 text-help text-ink-muted">
                {t("profile.identity.initialsHelp")}
              </p>
              {errors.initials ? (
                <p id={`${id}-initials-error`} role="alert" className="mt-1 text-help text-n">
                  {t(errors.initials)}
                </p>
              ) : null}
            </div>
            {formError ? (
              <p role="alert" className="text-help text-n">
                {t(formError)}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)} className="flex-1">
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={pending} className="flex-1">
                {t("profile.identity.save")}
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}
    </>
  );
}
