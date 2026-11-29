import type { CampaignRole } from "@/generated/prisma/enums";

/**
 * The one rule for whose critical/fumble entries a campaign leaves out: a DM's
 * own rolls, while the campaign has `showDmRolls` off. "DM" is the role in that
 * campaign, so the same person counts as a player wherever they play. Someone
 * no longer in the campaign (`role` null) is never hidden: their entries stay.
 * Shared by the rolls log, its form and the statistics/Crónica rolls, so they
 * can never disagree.
 *
 * @param {{ showDmRolls: boolean }} campaign - The campaign's setting.
 * @param {CampaignRole | null} role - The roller's role in that campaign, or null if they left.
 * @returns {boolean} True when the campaign hides that person's rolls.
 */
export function hidesRollsOf(campaign: { showDmRolls: boolean }, role: CampaignRole | null): boolean {
  return !campaign.showDmRolls && role === "DM";
}
