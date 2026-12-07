import type { DiceEventCampaignContext, DiceEventRow, DiceEventSkill } from "@/lib/diceEventService";

/** Pure rules of «La mesa», the summary on top of the critical and fumble log (RW-18). */

/** A skill as the summary names it: the catalogue entry plus the detail that tells two of them apart. */
export type SummarySkill = { skill: DiceEventSkill; detail: string | null };

/** One member's card. */
export type TableCardData = {
  userId: string;
  name: string;
  /** Their active character, or `null`. */
  characterName: string | null;
  isDm: boolean;
  critical: number;
  fumble: number;
  /** What they roll criticals with most («Le sonríe»), or `null` with none yet. */
  smiles: SummarySkill | null;
  /** What they fumble most («Le traiciona»). */
  betrays: SummarySkill | null;
};

/** What a retired or fallen character left behind. */
export type ClosedCharacterData = {
  characterId: string;
  name: string;
  playerName: string;
  status: "RETIRED" | "FALLEN";
  critical: number;
  fumble: number;
};

/** When a roll happened, as a sortable string. */
const moment = (row: DiceEventRow) => `${row.date} ${row.time ?? ""}`;

/**
 * The skill or attribute that comes up most in some rolls (conditions are not something one is good or bad at; a detail, such
 * as a Lore, counts on its own). A tie goes to the one rolled most recently.
 *
 * @param {DiceEventRow[]} rows - The rolls.
 * @returns {SummarySkill | null} The skill, or `null` with none.
 */
function topSkill(rows: DiceEventRow[]): SummarySkill | null {
  const tally = new Map<string, SummarySkill & { n: number; last: string }>();
  for (const row of rows) {
    if (row.skill.category === "CONDITION") continue;
    const key = `${row.skill.id} ${row.detail ?? ""}`;
    const entry = tally.get(key) ?? { skill: row.skill, detail: row.detail, n: 0, last: "" };
    entry.n += 1;
    if (moment(row) > entry.last) entry.last = moment(row);
    tally.set(key, entry);
  }
  const best = [...tally.values()].sort((a, b) => b.n - a.n || b.last.localeCompare(a.last))[0];
  return best ? { skill: best.skill, detail: best.detail } : null;
}

/**
 * Builds a campaign's «La mesa»: a card per selectable member, counting the rolls of their active character and those with no
 * character, plus one line per retired or fallen character that has rolls. Cards are alphabetical by what heads them (the
 * character, else the player), never by score, and a member with no rolls keeps theirs. Hidden DMs never appear: `members`
 * already leaves them out.
 *
 * @param {DiceEventRow[]} rows - The campaign's rolls (narrowed by arc if one is chosen).
 * @param {DiceEventCampaignContext["members"]} members - The members the log offers.
 * @returns {{ cards: TableCardData[]; closed: ClosedCharacterData[] }} The summary.
 */
export function buildTableSummary(
  rows: DiceEventRow[],
  members: DiceEventCampaignContext["members"],
): { cards: TableCardData[]; closed: ClosedCharacterData[] } {
  const isClosed = (row: DiceEventRow) => row.character !== null && row.character.status !== "ACTIVE";

  const cards = members
    .map((member) => {
      const own = rows.filter((row) => row.userId === member.userId && !isClosed(row));
      const criticals = own.filter((row) => row.kind === "CRITICAL");
      const fumbles = own.filter((row) => row.kind === "FUMBLE");
      return {
        userId: member.userId,
        name: member.name,
        characterName: member.character?.name ?? null,
        isDm: member.role === "DM",
        critical: criticals.length,
        fumble: fumbles.length,
        smiles: topSkill(criticals),
        betrays: topSkill(fumbles),
      };
    })
    .sort((a, b) => (a.characterName ?? a.name).localeCompare(b.characterName ?? b.name));

  const closed = new Map<string, ClosedCharacterData>();
  for (const row of rows.filter(isClosed)) {
    const character = row.character!;
    const entry = closed.get(character.id) ?? {
      characterId: character.id,
      name: character.name,
      playerName: row.userName,
      status: character.status as "RETIRED" | "FALLEN",
      critical: 0,
      fumble: 0,
    };
    entry[row.kind === "CRITICAL" ? "critical" : "fumble"] += 1;
    closed.set(character.id, entry);
  }

  return { cards, closed: [...closed.values()].sort((a, b) => a.name.localeCompare(b.name)) };
}

/**
 * Each player's most logged skill in some rolls, to suggest it first when logging.
 *
 * @param {DiceEventRow[]} rows - A campaign's rolls.
 * @returns {Record<string, string>} Skill id by user id.
 */
export function suggestedSkills(rows: DiceEventRow[]): Record<string, string> {
  const suggested: Record<string, string> = {};
  for (const userId of new Set(rows.map((row) => row.userId))) {
    const top = topSkill(rows.filter((row) => row.userId === userId));
    if (top) suggested[userId] = top.skill.id;
  }
  return suggested;
}
