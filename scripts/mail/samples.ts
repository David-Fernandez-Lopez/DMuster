/*
 * The sample messages the mail scripts use: one password reset and one invitation to a campaign, one invitation to the app, each in
 * Spanish and English. Pure: nothing here reads the environment or the database.
 */
import { buildInvitationEmail } from "../../src/lib/email/invitationEmail";
import { buildPasswordResetEmail } from "../../src/lib/passwordResetEmail";

export type Sample = { name: string; subject: string; text: string; html: string };

/**
 * Builds every sample message.
 *
 * @param {string} origin - The app's public origin, for the example links.
 * @returns {Sample[]} The samples, named like `password-reset-es`.
 */
export function buildSamples(origin: string): Sample[] {
  const samples: Sample[] = [];
  for (const locale of ["es", "en"] as const) {
    samples.push({
      name: `password-reset-${locale}`,
      ...buildPasswordResetEmail({ locale, name: "Ana", link: `${origin}/reset-password/ejemplo-de-token-de-un-solo-uso` }),
    });
    samples.push({
      name: `invitation-table-${locale}`,
      ...buildInvitationEmail({ locale, inviterName: "Paola", campaignName: "Academia", link: `${origin}/invite/ejemplo-de-token-de-un-solo-uso` }),
    });
    samples.push({
      name: `invitation-app-${locale}`,
      ...buildInvitationEmail({ locale, inviterName: "Paola", campaignName: null, link: `${origin}/invite/ejemplo-de-token-de-un-solo-uso` }),
    });
  }
  return samples;
}
