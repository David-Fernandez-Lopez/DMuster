import type { AppLocale } from "@/i18n/settings";
import { buildInvitationEmail } from "@/lib/email/invitationEmail";
import { isMailConfigured } from "@/lib/env";
import { sendMail } from "@/lib/mailer";

/** What happened to an invitation's email: sent, failed (the invitation still exists), or SMTP is not configured. */
export type InvitationMailOutcome = "sent" | "failed" | "disabled";

/**
 * Emails an invitation link to its recipient in the shared template (RW-34), when SMTP is configured. It never throws: a relay
 * that refuses leaves the invitation created and its link on screen, and the caller says the email did not go out.
 *
 * @param {{ to: string; locale: AppLocale; inviterName: string; campaignName: string | null; link: string }} input -
 *   Recipient, the inviter's language and name, the campaign (if any) and the link.
 * @returns {Promise<InvitationMailOutcome>} `"disabled"` without SMTP, `"failed"` if sending threw, `"sent"` otherwise.
 */
export async function sendInvitationEmail(input: {
  to: string;
  locale: AppLocale;
  inviterName: string;
  campaignName: string | null;
  link: string;
}): Promise<InvitationMailOutcome> {
  if (!isMailConfigured) return "disabled";
  try {
    const { to, ...rest } = input;
    await sendMail({ to, ...buildInvitationEmail(rest) });
    return "sent";
  } catch (error) {
    console.error("[INVITATIONS/MAIL] Failed to send the invitation email:", error);
    return "failed";
  }
}
