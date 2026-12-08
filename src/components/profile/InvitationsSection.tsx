"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import InvitationMenu from "@/components/profile/InvitationMenu";
import { useCopyToClipboard } from "@/components/useCopyToClipboard";
import { groupInvitations } from "@/lib/invitation";
import type { InvitationDto } from "@/lib/invitationService";
import Button from "@/components/ui/Button";
import CampaignBadge from "@/components/ui/CampaignBadge";
import FoldedSection from "@/components/ui/FoldedSection";

/** A campaign the current user is DM of, offered in the campaign picker. */
type DmCampaignOption = { id: string; name: string; tag: string };

interface InvitationsSectionProps {
  /** The invitations this user has sent, newest first. */
  invitations: InvitationDto[];
  /** Campaigns the user is DM of — the only ones an invitation may scope to. */
  dmCampaigns: DmCampaignOption[];
}

/** What a create/regenerate POST to `/api/invitations` resolves to. */
type CreateOutcome = { ok: true; url: string } | { ok: false; error: string };

/**
 * `/profile` section for managing invitations (roadmap #24), rendered only
 * for a user who is DM of at least one campaign. A form creates a new
 * single-use link, optionally scoped to one of the user's DM campaigns and a
 * role in it; the link is shown exactly once, with a copy button (falling
 * back to select-to-copy when the Clipboard API is unavailable, e.g. plain
 * HTTP on a LAN address). Below, the pending invitations first, then the accepted
 * ones and the expired or revoked ones, folded (RW-26). A pending one has a ⋯ menu —
 * "Regenerate link" and "Revoke" (only the hash is stored, so re-showing an old link is
 * impossible by design; regenerating revokes it and creates a fresh one).
 *
 * @param {InvitationsSectionProps} props - The user's sent invitations and DM campaigns.
 * @returns {JSX.Element} The invitations management section.
 */
export default function InvitationsSection({
  invitations,
  dmCampaigns,
}: InvitationsSectionProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const emailInputId = useId();
  const campaignSelectId = useId();
  const roleSelectId = useId();
  const { copyState, inputRef: linkInputRef, copy, reset: resetCopyState } = useCopyToClipboard();

  const [email, setEmail] = useState("");
  const [campaignId, setCampaignId] = useState("");
  const [role, setRole] = useState<"PLAYER" | "DM">("PLAYER");
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [readyLink, setReadyLink] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);

  /**
   * Posts a create-invitation request and normalizes the response.
   *
   * @param {{ email: string; campaignId?: string; role?: string }} payload - The invitation to create.
   * @returns {Promise<CreateOutcome>} The one-time link, or a translated error key.
   */
  async function submitInvitation(payload: {
    email: string;
    campaignId?: string;
    role?: string;
  }): Promise<CreateOutcome> {
    try {
      const response = await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        return { ok: false, error: body?.error ?? "invitations.errors.unknown" };
      }
      return { ok: true, url: body.data.url as string };
    } catch {
      return { ok: false, error: "invitations.errors.unknown" };
    }
  }

  /**
   * Submits the create form: validates client-side only via required fields,
   * posts the invitation, and on success shows the one-time link and resets
   * the form while refreshing the server-rendered list below.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - The submit event.
   */
  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setErrorKey(null);

    const result = await submitInvitation({
      email,
      campaignId: campaignId || undefined,
      role: campaignId ? role : undefined,
    });

    setIsPending(false);
    if (!result.ok) {
      setErrorKey(result.error);
      return;
    }

    setReadyLink(result.url);
    resetCopyState();
    setEmail("");
    setCampaignId("");
    setRole("PLAYER");
    router.refresh();
  }

  /**
   * Revokes a pending invitation, then immediately creates a fresh one for
   * the same email/campaign/role. The list is refreshed right after the
   * revoke succeeds — regardless of whether the re-create that follows also
   * succeeds — so the UI never keeps showing a row as pending after its link
   * has actually been revoked server-side.
   *
   * @param {InvitationDto} invitation - The pending invitation to regenerate.
   */
  async function handleRegenerate(invitation: InvitationDto) {
    setRegeneratingId(invitation.id);
    setErrorKey(null);

    try {
      const deleteResponse = await fetch(`/api/invitations/${invitation.id}`, {
        method: "DELETE",
      });
      if (!deleteResponse.ok) {
        const body = await deleteResponse.json().catch(() => null);
        setErrorKey(body?.error ?? "invitations.errors.unknown");
        return;
      }

      const result = await submitInvitation({
        email: invitation.email,
        campaignId: invitation.campaign?.id,
        role: invitation.role ?? undefined,
      });

      router.refresh();
      if (!result.ok) {
        setErrorKey(result.error);
        return;
      }

      setReadyLink(result.url);
      resetCopyState();
    } finally {
      setRegeneratingId(null);
    }
  }

  const groups = groupInvitations(invitations);

  /** One invitation: address, campaign or «Sin campaña», and what state it is in. */
  const row = (invitation: InvitationDto) => (
    <li key={invitation.id} className="flex items-center gap-2 border-t-[1px] border-border py-3 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-ui font-semibold text-ink">{invitation.email}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-help text-ink-muted">
          {invitation.campaign ? (
            <CampaignBadge tag={invitation.campaign.tag} colorSlot={invitation.campaign.colorSlot} shape="pill" />
          ) : (
            <span>{t("invitations.withoutCampaign")}</span>
          )}
          {invitation.role === "DM" ? <span>{t("campaigns.role.DM")}</span> : null}
          <span>
            {invitation.status !== "pending"
              ? t(`invitations.status.${invitation.status}`)
              : invitation.daysLeft <= 0
                ? t("invitations.expiresToday")
                : invitation.daysLeft === 1
                  ? t("invitations.expiresTomorrow")
                  : t("invitations.expiresIn", { count: invitation.daysLeft })}
          </span>
        </p>
      </div>
      {invitation.status === "pending" ? (
        <InvitationMenu
          invitationId={invitation.id}
          email={invitation.email}
          onRegenerate={() => handleRegenerate(invitation)}
          regenerating={regeneratingId === invitation.id}
        />
      ) : null}
    </li>
  );

  /** Copies the one-time link, or selects it for a manual copy (see `useCopyToClipboard`). */
  async function handleCopy() {
    if (readyLink) {
      await copy(readyLink);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ui text-ink-muted">{t("invitations.help")}</p>

      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-border p-3"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor={emailInputId} className="text-ui font-medium text-ink">
            {t("invitations.emailLabel")}
          </label>
          <input
            id={emailInputId}
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ink outline-none focus:border-brand"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={campaignSelectId} className="text-ui font-medium text-ink">
            {t("invitations.campaignLabel")}
          </label>
          <select
            id={campaignSelectId}
            value={campaignId}
            onChange={(event) => setCampaignId(event.target.value)}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ink"
          >
            <option value="">{t("invitations.noCampaign")}</option>
            {dmCampaigns.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.name} ({campaign.tag})
              </option>
            ))}
          </select>
        </div>

        {campaignId ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={roleSelectId} className="text-ui font-medium text-ink">
              {t("invitations.roleLabel")}
            </label>
            <select
              id={roleSelectId}
              value={role}
              onChange={(event) => setRole(event.target.value as "PLAYER" | "DM")}
              className="min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ink"
            >
              <option value="PLAYER">{t("campaigns.role.PLAYER")}</option>
              <option value="DM">{t("campaigns.role.DM")}</option>
            </select>
          </div>
        ) : null}

        <Button
          variant="primary"
          type="submit"
          disabled={isPending}
        >
          {isPending ? t("common.loading") : t("invitations.create")}
        </Button>

        {errorKey ? (
          <p className="text-ui text-n" role="alert">
            {t(errorKey)}
          </p>
        ) : null}
      </form>

      {readyLink ? (
        <div className="rounded-[var(--radius-control)] border border-brand bg-brand-soft p-3">
          <p className="text-ui font-semibold text-ink">{t("invitations.showOnce")}</p>
          <div className="mt-2 flex gap-2">
            <input
              ref={linkInputRef}
              type="text"
              readOnly
              value={readyLink}
              onFocus={(event) => event.currentTarget.select()}
              className="min-h-[44px] min-w-0 flex-1 truncate rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui text-ink"
            />
            <Button
              variant="secondary"
              onClick={handleCopy}
              className="shrink-0"
            >
              {copyState === "copied" ? t("invitations.copied") : t("invitations.copy")}
            </Button>
          </div>
          {copyState === "manual" ? (
            <p className="mt-2 text-help text-ink-muted">{t("invitations.copyManual")}</p>
          ) : null}
        </div>
      ) : null}

      {invitations.length === 0 ? <p className="text-ui text-ink-muted">{t("invitations.empty")}</p> : null}
      {groups.pending.length > 0 ? (
        <div>
          <h3 className="text-label font-bold uppercase text-ink-muted">
            {t("invitations.pending")} · {groups.pending.length}
          </h3>
          <ul>{groups.pending.map(row)}</ul>
        </div>
      ) : null}
      {groups.accepted.length > 0 ? (
        <FoldedSection onCard title={t("invitations.acceptedGroup")} count={groups.accepted.length}>
          <ul>{groups.accepted.map(row)}</ul>
        </FoldedSection>
      ) : null}
      {groups.closed.length > 0 ? (
        <FoldedSection onCard title={t("invitations.closed")} count={groups.closed.length}>
          <ul>{groups.closed.map(row)}</ul>
        </FoldedSection>
      ) : null}
    </div>
  );
}
