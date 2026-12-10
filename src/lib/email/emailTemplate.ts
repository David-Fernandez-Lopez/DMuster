import en from "@/i18n/locales/en.json";
import es from "@/i18n/locales/es.json";
import type { AppLocale } from "@/i18n/settings";

/** The look of every email (RW-34): Pergamino's tokens, written out because email clients know nothing of our stylesheet. */
export const EMAIL_COLORS = {
  ground: "#f2ece0",
  card: "#f8f3ea",
  border: "#d8cbb8",
  ink: "#43382c",
  muted: "#6b5d4c",
  brand: "#7a4a2e",
  onBrand: "#f8f3ea",
  /** The logo badge's own ground, so a blocked image leaves a solid square rather than a broken-image icon. */
  badge: "#2c2519",
} as const;

/** The `cid:` the logo is referenced by; `sendMail` attaches the image under this id, so it shows without any remote loading. */
export const LOGO_CID = "dmuster-logo";

const SERIF = "'Cinzel', Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * Escapes the characters that are significant in HTML text and attributes.
 *
 * @param {string} value - Raw text.
 * @returns {string} The text, safe to place in an element or a quoted attribute.
 */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Replaces `{{key}}` placeholders, the same syntax the locale files use.
 *
 * @param {string} template - Text from the locale file.
 * @param {Record<string, string>} values - Placeholder values.
 * @returns {string} The filled-in text.
 */
export function interpolate(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) => values[key] ?? match);
}

/**
 * The shared wording of every email (footer, link fallback), from the same locale files the UI uses.
 *
 * @param {AppLocale} locale - The recipient's language.
 * @returns {{ footer: string; linkFallback: string; tagline: string }}
 */
export function emailCopy(locale: AppLocale) {
  return (locale === "en" ? en : es).email;
}

/** What `renderEmail` needs to lay out one message. */
export type EmailContent = {
  locale: AppLocale;
  /** The line mail apps show after the subject; hidden in the body. */
  preheader: string;
  /** The heading, in the serif face. */
  title: string;
  /** Body paragraphs, plain text (escaped here). */
  paragraphs: string[];
  /** The one action. */
  button: { label: string; url: string };
  /** Small print under the button (expiry, «ignore this if…»). */
  notes: string[];
};

/**
 * Lays out one email in the sober template (RW-34): the wordmark over a light card, a serif title, text, one button, the link
 * repeated as plain text, small print and a footer. It is built for Gmail and Outlook, which ignore stylesheets and modern layout:
 * **tables, inline styles and `bgcolor` attributes only** (no `<style>`, classes, flex, grid, variables or `position`), a 600 px
 * column, a bulletproof button (a coloured table cell with the link filling it), images with their size and `alt`, and the
 * logo an inline attachment (`cid:`, so it needs no public URL and shows on a localhost or LAN deployment too) with the brand's name as text next to it, so it reads with images blocked. Everything interpolated is escaped. The plain-text part
 * carries the same content, so the two never drift.
 *
 * @param {EmailContent} content - The message's wording and its action.
 * @returns {{ text: string; html: string }} The two parts of the message.
 */
export function renderEmail(content: EmailContent): { text: string; html: string } {
  const copy = emailCopy(content.locale);
  const c = EMAIL_COLORS;
  const text = [
    content.title,
    "",
    ...content.paragraphs.flatMap((paragraph) => [paragraph, ""]),
    content.button.label,
    content.button.url,
    "",
    ...content.notes,
    "",
    "--",
    copy.footer,
  ].join("\n");

  const paragraph = (value: string, style = `font-size:16px;line-height:24px;color:${c.ink};`) =>
    `<p style="margin:0 0 16px 0;font-family:${SANS};${style}">${escapeHtml(value)}</p>`;

  const html = `<!DOCTYPE html>
<html lang="${content.locale}" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(content.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${c.ground};" bgcolor="${c.ground}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${c.ground};font-size:1px;line-height:1px;">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.ground}" style="background-color:${c.ground};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td style="padding:0 4px 16px 4px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="40" height="40" bgcolor="${c.badge}" style="width:40px;height:40px;background-color:${c.badge};border-radius:8px;"><img src="cid:${LOGO_CID}" width="40" height="40" alt="" style="display:block;border:0;border-radius:8px;"></td>
<td width="12" style="width:12px;font-size:1px;line-height:1px;">&nbsp;</td>
<td style="font-family:${SERIF};font-size:22px;line-height:28px;font-weight:bold;letter-spacing:1px;color:${c.ink};">DMuster</td>
</tr></table>
</td></tr>
<tr><td bgcolor="${c.card}" style="background-color:${c.card};border:1px solid ${c.border};border-radius:14px;padding:28px 24px;">
<h1 style="margin:0 0 16px 0;font-family:${SERIF};font-size:24px;line-height:32px;font-weight:bold;color:${c.ink};">${escapeHtml(content.title)}</h1>
${content.paragraphs.map((value) => paragraph(value)).join("\n")}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px 0;"><tr>
<td align="center" bgcolor="${c.brand}" style="background-color:${c.brand};border-radius:8px;"><a href="${escapeHtml(content.button.url)}" style="display:inline-block;padding:15px 28px;font-family:${SANS};font-size:16px;line-height:18px;font-weight:bold;color:${c.onBrand};text-decoration:none;">${escapeHtml(content.button.label)}</a></td>
</tr></table>
${paragraph(copy.linkFallback, `font-size:14px;line-height:20px;color:${c.muted};margin-bottom:4px;`)}
<p style="margin:0 0 16px 0;font-family:${SANS};font-size:14px;line-height:20px;word-break:break-all;"><a href="${escapeHtml(content.button.url)}" style="color:${c.brand};">${escapeHtml(content.button.url)}</a></p>
${content.notes.map((value) => paragraph(value, `font-size:14px;line-height:20px;color:${c.muted};margin-bottom:8px;`)).join("\n")}
</td></tr>
<tr><td style="padding:16px 4px 0 4px;font-family:${SANS};font-size:13px;line-height:18px;color:${c.muted};">${escapeHtml(copy.footer)}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { text, html };
}
