import type { CampaignRole, DiceEventKind, SkillCategory } from "@/generated/prisma/enums";
import { hidesRollsOf } from "@/lib/diceVisibility";

/**
 * A critical or fumble as statistics and the Crónica use it. `userId` is who
 * rolled it: the owner of the roll. `characterId` only records which character
 * it was credited to and never changes who it belongs to.
 */
export type StatRoll = {
  id: string;
  campaignId: string;
  /** Who rolled it, whatever character (active, retired, fallen or none) it is credited to. */
  userId: string;
  characterId: string | null;
  kind: DiceEventKind;
  skill: { id: string; key: string; category: SkillCategory; nameEs: string; nameEn: string };
  /** "YYYY-MM-DD", the roll's own date (a roll at 00:21 stays on that day). */
  date: string;
  /** "HH:MM" or null. */
  time: string | null;
  /** Who typed it in (the Cronista archetype counts these). */
  createdById: string;
  /** Came from the Excel import (`importKey` set) rather than logged in the app. */
  imported: boolean;
};

/** A campaign's visibility setting and current roles, to apply `showDmRolls`. */
export type RollVisibility = {
  id: string;
  showDmRolls: boolean;
  /** Current role of each member; anyone absent has left the campaign. */
  roles: Map<string, CampaignRole>;
};

/** Optional narrowing of a set of rolls. */
export type RollFilter = {
  /** First day counted, "YYYY-MM-DD" (inclusive). */
  from?: string;
  /** Last day counted, "YYYY-MM-DD" (inclusive). */
  to?: string;
  /** Only these campaigns. */
  campaignIds?: string[];
  /** Leave out the entries imported from the Excel (pending decision P1 of the Crónica). */
  excludeImported?: boolean;
};

/**
 * Leaves out the rolls a campaign hides: its DMs' own while `showDmRolls` is
 * off (`hidesRollsOf`, the same rule as the rolls log). Rolls of a campaign
 * missing from `campaigns` are kept.
 *
 * @param {StatRoll[]} rolls - Rolls to check.
 * @param {RollVisibility[]} campaigns - Each campaign's setting and roles.
 * @returns {StatRoll[]} The rolls statistics may count.
 */
export function visibleRolls(rolls: StatRoll[], campaigns: RollVisibility[]): StatRoll[] {
  const byId = new Map(campaigns.map((campaign) => [campaign.id, campaign]));
  return rolls.filter((roll) => {
    const campaign = byId.get(roll.campaignId);
    return !campaign || !hidesRollsOf(campaign, campaign.roles.get(roll.userId) ?? null);
  });
}

/**
 * Narrows rolls to a period (inclusive ISO days, as `periodBounds` gives),
 * some campaigns and/or the ones logged in the app.
 *
 * @param {StatRoll[]} rolls - Rolls to narrow.
 * @param {RollFilter} filter - What to keep; every field is optional.
 * @returns {StatRoll[]} The matching rolls, in the same order.
 */
export function filterRolls(rolls: StatRoll[], filter: RollFilter): StatRoll[] {
  const campaigns = filter.campaignIds ? new Set(filter.campaignIds) : null;
  return rolls.filter(
    (roll) =>
      (!filter.from || roll.date >= filter.from) &&
      (!filter.to || roll.date <= filter.to) &&
      (!campaigns || campaigns.has(roll.campaignId)) &&
      (!filter.excludeImported || !roll.imported),
  );
}

/**
 * A player's own rolls: matched by who rolled them, never by character, so
 * everything credited to their characters (active, retired or fallen) and
 * everything without one still counts as theirs. This is the guarantee the
 * Crónica relies on ("las tiradas de un jugador siguen siendo suyas").
 *
 * @param {StatRoll[]} rolls - Rolls already made visible (`visibleRolls`).
 * @param {string} userId - The player.
 * @returns {StatRoll[]} Their rolls.
 */
export function rollsOfPlayer(rolls: StatRoll[], userId: string): StatRoll[] {
  return rolls.filter((roll) => roll.userId === userId);
}
