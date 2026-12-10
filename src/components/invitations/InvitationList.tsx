"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import InvitationLinkBox from "@/components/invitations/InvitationLinkBox";
import InvitationMenu from "@/components/profile/InvitationMenu";
import CampaignBadge from "@/components/ui/CampaignBadge";
import FoldedSection from "@/components/ui/FoldedSection";
import Panel from "@/components/ui/Panel";
import { groupInvitations } from "@/lib/invitation";
import type { InvitationDto } from "@/lib/invitationService";

interface InvitationListProps {
  invitations: InvitationDto[];
  /** In the profile every row names its campaign (or «Sin campaña»); in a campaign's tab they all share one. */
  showCampaign: boolean;
}

/**
 * The invitations of a campaign's Jugadores tab and of the profile (RW-33): pending first, then the accepted ones (with the name of
 * whoever joined) and the expired or revoked ones, folded. A pending row's ⋯ has «Reenviar» (a fresh link, shown once in a panel)
 * and «Cancelar invitación»; both confirm first, and the API decides who may.
 *
 * @param {InvitationListProps} props
 * @returns {JSX.Element}
 */
export default function InvitationList({ invitations, showCampaign }: InvitationListProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [newLink, setNewLink] = useState<{ email: string; url: string; emailSent: boolean | null } | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const groups = groupInvitations(invitations);

  /** Asks the API for a fresh link for a pending invitation; the old one stops working. */
  async function regenerate(invitation: InvitationDto) {
    setRegeneratingId(invitation.id);
    setErrorKey(null);
    try {
      const response = await fetch(`/api/invitations/${invitation.id}/regenerate`, { method: "POST" });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setErrorKey(body?.error ?? "invitations.errors.unknown");
      } else {
        setNewLink({ email: invitation.email, url: body.data.url as string, emailSent: body.data.emailSent ?? null });
      }
      router.refresh();
    } catch (error) {
      console.error("[INVITATIONS/REGENERATE] The request failed:", error);
      setErrorKey("invitations.errors.unknown");
    } finally {
      setRegeneratingId(null);
    }
  }

  /** One invitation: address, campaign (or its sender), and what state it is in. */
  const row = (invitation: InvitationDto) => (
    <li key={invitation.id} data-invitation={invitation.email} className="flex items-center gap-2 border-t-[1px] border-border py-3 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-ui font-semibold text-ink">{invitation.email}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-help text-ink-muted">
          {showCampaign ? (
            invitation.campaign ? (
              <CampaignBadge tag={invitation.campaign.tag} colorSlot={invitation.campaign.colorSlot} shape="pill" />
            ) : (
              <span>{t("invitations.withoutCampaign")}</span>
            )
          ) : null}
          {invitation.role === "DM" ? <span>{t("campaigns.role.DM")}</span> : null}
          <span>
            {invitation.status === "accepted" && invitation.acceptedByName
              ? t("invitations.acceptedBy", { name: invitation.acceptedByName })
              : invitation.status !== "pending"
                ? t(`invitations.status.${invitation.status}`)
                : invitation.daysLeft <= 0
                  ? t("invitations.expiresToday")
                  : invitation.daysLeft === 1
                    ? t("invitations.expiresTomorrow")
                    : t("invitations.expiresIn", { count: invitation.daysLeft })}
          </span>
          {!showCampaign ? <span>{t("invitations.invitedBy", { name: invitation.invitedByName })}</span> : null}
        </p>
      </div>
      {invitation.status === "pending" ? (
        <InvitationMenu
          invitationId={invitation.id}
          email={invitation.email}
          onRegenerate={() => regenerate(invitation)}
          regenerating={regeneratingId === invitation.id}
        />
      ) : null}
    </li>
  );

  return (
    <div className="flex flex-col gap-3">
      {errorKey ? (
        <p className="text-ui text-n" role="alert">
          {t(errorKey)}
        </p>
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
      {newLink ? (
        <Panel title={t("invitations.newLinkTitle")} subtitle={newLink.email} onClose={() => setNewLink(null)}>
          <InvitationLinkBox link={newLink.url} email={newLink.email} emailSent={newLink.emailSent} />
        </Panel>
      ) : null}
    </div>
  );
}
