import en from "@/i18n/locales/en.json";
import es from "@/i18n/locales/es.json";
import type { AppLocale } from "@/i18n/settings";
import { interpolate, renderEmail } from "@/lib/email/emailTemplate";
import { INVITATION_TTL_DAYS } from "@/lib/invitation";

/**
 * Builds the invitation email (RW-34) in the sender's language (the invitee has no account yet): «Paola te invita a su mesa
 * Academia» for a campaign, «Paola te invita a DMuster» for an account alone. Same template as the password reset.
 *
 * @param {{ locale: AppLocale; inviterName: string; campaignName: string | null; link: string }} input -
 *   Language, who invites, the campaign (if any) and the one-time link.
 * @returns {{ subject: string; text: string; html: string }} The message content.
 */
export function buildInvitationEmail(input: {
  locale: AppLocale;
  inviterName: string;
  campaignName: string | null;
  link: string;
}): { subject: string; text: string; html: string } {
  const copy = (input.locale === "en" ? en : es).invitations.email;
  const values = { inviter: input.inviterName, campaign: input.campaignName ?? "", days: String(INVITATION_TTL_DAYS) };
  const title = interpolate(input.campaignName ? copy.titleTable : copy.titleApp, values);

  const { text, html } = renderEmail({
    locale: input.locale,
    preheader: interpolate(copy.preheader, values),
    title,
    paragraphs: [input.campaignName ? interpolate(copy.introTable, values) : copy.introApp],
    button: { label: copy.button, url: input.link },
    notes: [interpolate(copy.expiry, values), copy.ignore],
  });

  return { subject: title, text, html };
}
