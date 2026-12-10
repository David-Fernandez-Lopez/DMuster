import type { Session } from "next-auth";

import type { AppLocale } from "@/i18n/settings";
import type { InvitationDto } from "@/lib/invitationService";
import { sendInvitationEmail } from "@/lib/invitationMailService";

/**
 * Emails a just-created or resent invitation for the routes (RW-34), in the sender's language, and reports the outcome the way the
 * API answers it: `true` sent, `false` failed, `null` when SMTP is not configured.
 *
 * @param {Session["user"]} user - The signed-in sender.
 * @param {InvitationDto} invitation - The invitation (its email and campaign).
 * @param {string} link - The one-time link.
 * @returns {Promise<boolean | null>}
 */
export async function mailInvitation(
  user: Session["user"],
  invitation: InvitationDto,
  link: string,
): Promise<boolean | null> {
  const outcome = await sendInvitationEmail({
    to: invitation.email,
    locale: (user.locale ?? "es") as AppLocale,
    inviterName: user.name ?? "",
    campaignName: invitation.campaign?.name ?? null,
    link,
  });
  return outcome === "disabled" ? null : outcome === "sent";
}
