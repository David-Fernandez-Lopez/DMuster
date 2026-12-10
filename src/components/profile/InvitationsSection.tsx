"use client";

import { useTranslation } from "react-i18next";

import CreateInvitationForm from "@/components/invitations/CreateInvitationForm";
import InvitationList from "@/components/invitations/InvitationList";
import type { InvitationDto } from "@/lib/invitationService";

interface InvitationsSectionProps {
  /** The invitations this user has sent, newest first. */
  invitations: InvitationDto[];
}

/**
 * `/profile` section for invitations (RW-26, RW-33), rendered only for a user who is DM of at least one campaign. Invitations to a
 * campaign are made from its Jugadores tab; this card keeps the history of everything the user sent (with who joined) and creates
 * the ones without a campaign, an account alone. Pending ones can be resent or cancelled from their ⋯.
 *
 * @param {InvitationsSectionProps} props - The user's sent invitations.
 * @returns {JSX.Element} The invitations section.
 */
export default function InvitationsSection({ invitations }: InvitationsSectionProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ui text-ink-muted">{t("invitations.profileHelp")}</p>
      <div className="rounded-[var(--radius-control)] border border-border p-3">
        <CreateInvitationForm />
      </div>
      <InvitationList invitations={invitations} showCampaign />
    </div>
  );
}
