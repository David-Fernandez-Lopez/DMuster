import { buildInvitationEmail } from "@/lib/email/invitationEmail";
import { EMAIL_COLORS, escapeHtml, renderEmail } from "@/lib/email/emailTemplate";
import { buildPasswordResetEmail } from "@/lib/passwordResetEmail";

const ORIGIN = "https://dmuster.example";
const LINK = `${ORIGIN}/invite/tok`;

/** WCAG relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio of two colours. */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const samples = (["es", "en"] as const).flatMap((locale) => [
  ["password reset", locale, buildPasswordResetEmail({ locale, name: "Ana", link: `${ORIGIN}/reset-password/tok` })] as const,
  ["invitation to a table", locale, buildInvitationEmail({ locale, inviterName: "Paola", campaignName: "Academia", link: LINK })] as const,
  ["invitation to the app", locale, buildInvitationEmail({ locale, inviterName: "Paola", campaignName: null, link: LINK })] as const,
]);

describe("the email template (RW-34)", () => {
  it.each(samples)("%s (%s) survives Gmail and Outlook: tables, inline styles, no modern layout", (_name, _locale, { html }) => {
    expect(html).not.toMatch(/<style|<link|<script/i);
    expect(html).not.toMatch(/\bclass=/i);
    expect(html).not.toMatch(/display:\s*(flex|grid)|position:|var\(|@media|@font-face/i);
    expect(html).toContain('<table role="presentation"');
    expect(html).toContain('name="color-scheme" content="light only"');
    // Every image carries its size and an alt, so it lays out the same with images blocked.
    for (const image of html.match(/<img [^>]*>/g) ?? []) {
      expect(image).toMatch(/width="\d+"/);
      expect(image).toMatch(/height="\d+"/);
      expect(image).toMatch(/\balt="/);
    }
    // The button is a coloured table cell with the link filling it.
    expect(html).toMatch(/<td align="center" bgcolor="#7a4a2e"[^>]*><a href="[^"]+"/);
  });

  it.each(samples)("%s (%s) keeps its plain-text part with the link on its own line and a serif title", (_name, _locale, { text, html }) => {
    expect(text).toMatch(/^https:\/\/dmuster\.example\/(invite|reset-password)\/tok$/m);
    expect(html).toMatch(/<h1 [^>]*font-family:'Cinzel', Georgia/);
    expect(html).toContain("DMuster</td>"); // the wordmark is text, so it reads with images blocked
    expect(html).toContain('src="cid:dmuster-logo"'); // an inline attachment: no public URL needed
  });

  it("repeats the link as visible text under the button", () => {
    const { html } = buildInvitationEmail({ locale: "es", inviterName: "Paola", campaignName: null, link: LINK });
    expect(html.split(`href="${LINK}"`)).toHaveLength(3); // button + the plain link
    expect(html).toContain(`>${LINK}</a>`);
  });

  it("escapes what it interpolates: a name shaped like a tag and a link with a quote", () => {
    const evil = buildPasswordResetEmail({ locale: "es", name: "<b>Ana</b>", link: `${ORIGIN}/reset-password/a"onmouseover="x` });
    expect(evil.html).not.toContain("<b>Ana</b>");
    expect(evil.html).toContain("&lt;b&gt;Ana&lt;/b&gt;");
    expect(evil.html).not.toContain('"onmouseover="');
    const out = renderEmail({ locale: "es", preheader: "<i>", title: "<script>", paragraphs: ["a & b"], button: { label: "<u>", url: LINK }, notes: [] });
    expect(out.html).not.toMatch(/<script>|<i>|<u>/);
    expect(escapeHtml(`"'&<>`)).toBe("&quot;&#39;&amp;&lt;&gt;");
  });

  it("names the table for a campaign invitation and the app for an account alone", () => {
    const table = buildInvitationEmail({ locale: "es", inviterName: "Paola", campaignName: "Academia", link: LINK });
    expect(table.subject).toBe("Paola te invita a su mesa «Academia»");
    expect(table.text).toContain("caduca en 7 días");
    const app = buildInvitationEmail({ locale: "en", inviterName: "Paola", campaignName: null, link: LINK });
    expect(app.subject).toBe("Paola invites you to DMuster");
    expect(app.html).toContain("expires in 7 days");
  });

  it("keeps the password-reset wording it always had (subject, expiry)", () => {
    const mail = buildPasswordResetEmail({ locale: "es", name: "Ana", link: `${ORIGIN}/reset-password/tok` });
    expect(mail.subject).toBe("Restablece tu contraseña de DMuster");
    expect(mail.text).toContain("caduca en 60 minutos");
  });

  it("holds its colours to WCAG AA", () => {
    const c = EMAIL_COLORS;
    expect(contrast(c.onBrand, c.brand)).toBeGreaterThanOrEqual(4.5); // button text
    expect(contrast(c.ink, c.card)).toBeGreaterThanOrEqual(4.5); // body
    expect(contrast(c.muted, c.card)).toBeGreaterThanOrEqual(4.5); // small print
    expect(contrast(c.muted, c.ground)).toBeGreaterThanOrEqual(4.5); // footer
    expect(contrast(c.brand, c.card)).toBeGreaterThanOrEqual(4.5); // the plain link
  });
});
