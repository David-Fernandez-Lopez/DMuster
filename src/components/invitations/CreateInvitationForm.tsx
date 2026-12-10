"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import InvitationLinkBox from "@/components/invitations/InvitationLinkBox";
import Button from "@/components/ui/Button";

const FIELD =
  "min-h-[44px] w-full rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui text-ink outline-none focus:border-brand";

interface CreateInvitationFormProps {
  /** The campaign the invitation is for. Without one it is an invitation to the app alone (the profile's). */
  campaignId?: string;
}

/**
 * Creates a single-use invitation by email (RW-33): from a campaign's «Invitar a la mesa» panel it carries the campaign and a role
 * (Jugador by default); from the profile it carries none. The API checks the master's rights. On success the one-time link is shown
 * to copy and the list behind refreshes; a refusal shows its reason under the form.
 *
 * @param {CreateInvitationFormProps} props
 * @returns {JSX.Element}
 */
export default function CreateInvitationForm({ campaignId }: CreateInvitationFormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const id = useId();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"PLAYER" | "DM">("PLAYER");
  const [pending, setPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [link, setLink] = useState<{ url: string; email: string; emailSent: boolean | null } | null>(null);

  /** Posts the invitation; shows the link on success, the reason otherwise. */
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setErrorKey(null);
    try {
      const response = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...(campaignId ? { campaignId, role } : {}) }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setErrorKey(body?.error ?? "invitations.errors.unknown");
        return;
      }
      setLink({ url: body.data.url as string, email, emailSent: body.data.emailSent ?? null });
      setEmail("");
      setRole("PLAYER");
      router.refresh();
    } catch (error) {
      console.error("[INVITATIONS/CREATE] The request failed:", error);
      setErrorKey("invitations.errors.unknown");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-email`} className="text-ui font-medium text-ink">
            {t("invitations.emailLabel")}
          </label>
          <input
            id={`${id}-email`}
            type="email"
            required
            value={email}
            autoComplete="off"
            onChange={(event) => setEmail(event.target.value)}
            className={FIELD}
          />
        </div>
        {campaignId ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-role`} className="text-ui font-medium text-ink">
              {t("invitations.roleLabel")}
            </label>
            <select id={`${id}-role`} value={role} onChange={(event) => setRole(event.target.value as "PLAYER" | "DM")} className={FIELD}>
              <option value="PLAYER">{t("campaigns.role.PLAYER")}</option>
              <option value="DM">{t("campaigns.role.DM")}</option>
            </select>
          </div>
        ) : null}
        <Button variant="primary" type="submit" disabled={pending}>
          {pending ? t("common.loading") : t("invitations.create")}
        </Button>
        {errorKey ? (
          <p className="text-ui text-n" role="alert">
            {t(errorKey)}
          </p>
        ) : null}
      </form>
      {link ? <InvitationLinkBox link={link.url} email={link.email} emailSent={link.emailSent} /> : null}
    </div>
  );
}
