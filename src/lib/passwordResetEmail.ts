import type { AppLocale } from "@/i18n/settings";
import en from "@/i18n/locales/en.json";
import es from "@/i18n/locales/es.json";
import { interpolate, renderEmail } from "@/lib/email/emailTemplate";
import { PASSWORD_RESET_TTL_MINUTES } from "@/lib/passwordReset";

/**
 * Builds the password-reset email in the recipient's language, from the same locale files the UI uses, in the shared template
 * (RW-34). Everything placed in the HTML part, the link included, is escaped.
 *
 * @param {{ locale: AppLocale; name: string; link: string }} input - Language, recipient's name and reset URL.
 * @returns {{ subject: string; text: string; html: string }} The message content.
 */
export function buildPasswordResetEmail(input: {
  locale: AppLocale;
  name: string;
  link: string;
}): { subject: string; text: string; html: string } {
  const copy = (input.locale === "en" ? en : es).passwordReset.email;
  const values = { name: input.name, minutes: String(PASSWORD_RESET_TTL_MINUTES) };

  const { text, html } = renderEmail({
    locale: input.locale,
    preheader: copy.preheader,
    title: copy.title,
    paragraphs: [interpolate(copy.greeting, values), copy.intro],
    button: { label: copy.button, url: input.link },
    notes: [interpolate(copy.expiry, values), copy.ignore],
  });

  return { subject: copy.subject, text, html };
}
