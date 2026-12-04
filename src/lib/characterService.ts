import type { Prisma } from "@/generated/prisma/client";
import { CampaignRole, type CharacterStatus } from "@/generated/prisma/enums";
import { getCampaignRole } from "@/lib/authz";
import { isFutureMonth, isLaterMonth, monthToStartedAt, startedAtToMonth } from "@/lib/characterDates";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { lockRow } from "@/lib/rowLock";
import { todayIso } from "@/lib/today";
import type { CharacterCreateInput, CharacterUpdateInput } from "@/lib/validation/character";

/** A character as the UI needs it, with how many log entries it holds. */
export type CharacterRow = {
  id: string;
  campaignId: string;
  userId: string;
  userName: string;
  name: string;
  concept: string | null;
  status: CharacterStatus;
  epitaph: string | null;
  /** ISO timestamp. */
  startedAt: string;
  /** The month it started in, "YYYY-MM", as the application's clock reads it (what the UI shows and edits). */
  startedMonth: string;
  /** ISO timestamp, or `null` while active. */
  endedAt: string | null;
  eventCount: number;
};

/** Result of a character mutation. `error` holds an i18n key on failure. */
export type CharacterMutationResult =
  | { ok: true; characterId: string }
  | { ok: false; error: string };

/** Result of assigning earlier entries: how many moved. */
export type AssignEntriesResult =
  | { ok: true; count: number }
  | { ok: false; error: string };

/** A player's entries in a campaign that have no character yet, by kind. */
export type UnassignedEntryCount = { critical: number; fumble: number };

/** Columns read for a character row. */
const CHARACTER_SELECT = {
  id: true,
  campaignId: true,
  userId: true,
  user: { select: { name: true } },
  name: true,
  concept: true,
  status: true,
  epitaph: true,
  startedAt: true,
  endedAt: true,
  _count: { select: { diceEvents: true } },
} satisfies Prisma.CharacterSelect;

/**
 * Flattens a character as read into the UI row.
 *
 * @param {Prisma.CharacterGetPayload<{ select: typeof CHARACTER_SELECT }>} row - The row as read.
 * @returns {CharacterRow} The UI row.
 */
function toCharacterRow(row: Prisma.CharacterGetPayload<{ select: typeof CHARACTER_SELECT }>): CharacterRow {
  return {
    id: row.id,
    campaignId: row.campaignId,
    userId: row.userId,
    userName: row.user.name,
    name: row.name,
    concept: row.concept,
    status: row.status,
    epitaph: row.epitaph,
    startedAt: row.startedAt.toISOString(),
    startedMonth: startedAtToMonth(row.startedAt, env.APP_TIMEZONE),
    endedAt: row.endedAt?.toISOString() ?? null,
    eventCount: row._count.diceEvents,
  };
}

/** Thrown inside a transaction to roll it back and answer with an i18n key. */
class CharacterError extends Error {
  constructor(readonly key: string) {
    super(key);
  }
}

/**
 * Reads a player's active character in a campaign. Used when an entry is
 * logged, and inside this service's transactions.
 *
 * @param {Prisma.TransactionClient | typeof prisma} client - Client or transaction to read through.
 * @param {string} campaignId - Id of the campaign.
 * @param {string} userId - Id of the player.
 * @returns {Promise<string | null>} The active character's id, or `null`.
 */
export async function getActiveCharacterId(
  client: Prisma.TransactionClient | typeof prisma,
  campaignId: string,
  userId: string,
): Promise<string | null> {
  const active = await client.character.findFirst({
    where: { campaignId, userId, status: "ACTIVE" },
    select: { id: true },
  });
  return active?.id ?? null;
}

/**
 * Checks that `actorId` may manage `userId`'s characters in the campaign: the
 * player themselves or any DM of that campaign.
 *
 * @param {Prisma.TransactionClient} tx - Transaction to read through.
 * @param {string} campaignId - Id of the campaign.
 * @param {string} actorId - User making the change.
 * @param {string} userId - Player the character belongs to.
 * @throws {CharacterError} `characters.errors.forbidden` when they may not.
 */
async function assertCanManage(
  tx: Prisma.TransactionClient,
  campaignId: string,
  actorId: string,
  userId: string,
): Promise<void> {
  if (actorId === userId) return;
  if ((await getCampaignRole(actorId, campaignId, tx)) !== CampaignRole.DM) {
    throw new CharacterError("characters.errors.forbidden");
  }
}

/**
 * Runs a character mutation in a transaction holding the campaign row lock, so
 * two changes for the same campaign never interleave (the "one active
 * character" rule is a cross-row invariant, see rowLock.ts). Maps a
 * CharacterError to its key and anything else to `characters.errors.unknown`.
 *
 * @template T
 * @param {string} campaignId - Campaign whose row is locked.
 * @param {string} scope - `[MODULE/ACTION]` prefix for the server log.
 * @param {(tx: Prisma.TransactionClient) => Promise<T>} work - The mutation.
 * @returns {Promise<{ ok: true; value: T } | { ok: false; error: string }>} Its result or an error key.
 */
async function underCampaignLock<T>(
  campaignId: string,
  scope: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    const value = await prisma.$transaction(async (tx) => {
      await lockRow(tx, "campaign", campaignId);
      return work(tx);
    });
    return { ok: true, value };
  } catch (error) {
    if (error instanceof CharacterError) {
      return { ok: false, error: error.key };
    }
    console.error(`[${scope}] Failed:`, error);
    return { ok: false, error: "characters.errors.unknown" };
  }
}

/**
 * Lists a campaign's characters, current and past: by player name, then the
 * active one first and the rest newest first.
 *
 * @param {string} campaignId - Id of the campaign.
 * @returns {Promise<CharacterRow[]>} The characters.
 */
export async function listCharacters(campaignId: string): Promise<CharacterRow[]> {
  const rows = await prisma.character.findMany({
    where: { campaignId },
    orderBy: [{ user: { name: "asc" } }, { status: "asc" }, { startedAt: "desc" }],
    select: CHARACTER_SELECT,
  });
  return rows.map(toCharacterRow);
}

/**
 * Counts a player's entries in a campaign that have no character, split by
 * kind: what `assignPreviousEntries` would move ("Give {name} your N earlier rolls").
 *
 * @param {string} campaignId - Id of the campaign.
 * @param {string} userId - Id of the player.
 * @returns {Promise<UnassignedEntryCount>} Criticals and fumbles without a character.
 */
export async function countUnassignedEntries(
  campaignId: string,
  userId: string,
): Promise<UnassignedEntryCount> {
  const groups = await prisma.diceEvent.groupBy({
    by: ["kind"],
    where: { campaignId, userId, characterId: null },
    _count: { _all: true },
  });
  const count = (kind: string) => groups.find((g) => g.kind === kind)?._count._all ?? 0;
  return { critical: count("CRITICAL"), fumble: count("FUMBLE") };
}

/**
 * Key of a (campaign, player) pair in the maps this service returns.
 *
 * @param {string} campaignId - Id of the campaign.
 * @param {string} userId - Id of the player.
 * @returns {string} `campaignId:userId`.
 */
export function pairKey(campaignId: string, userId: string): string {
  return `${campaignId}:${userId}`;
}

/**
 * Counts the entries without a character per (campaign, player), split by kind,
 * in one query: what each player could give a new character. Scope it to a
 * campaign (players page), a player (their campaign list) or both.
 *
 * @param {{ campaignId?: string | string[]; userId?: string }} scope - Which entries to count.
 * @returns {Promise<Map<string, UnassignedEntryCount>>} Counts by `pairKey`; pairs with none are absent.
 */
export async function countUnassignedEntriesByPlayer(scope: {
  campaignId?: string | string[];
  userId?: string;
}): Promise<Map<string, UnassignedEntryCount>> {
  const groups = await prisma.diceEvent.groupBy({
    by: ["campaignId", "userId", "kind"],
    where: {
      characterId: null,
      ...(Array.isArray(scope.campaignId)
        ? { campaignId: { in: scope.campaignId } }
        : scope.campaignId
          ? { campaignId: scope.campaignId }
          : {}),
      ...(scope.userId ? { userId: scope.userId } : {}),
    },
    _count: { _all: true },
  });
  const counts = new Map<string, UnassignedEntryCount>();
  for (const group of groups) {
    const key = pairKey(group.campaignId, group.userId);
    const entry = counts.get(key) ?? { critical: 0, fumble: 0 };
    if (group.kind === "CRITICAL") entry.critical = group._count._all;
    else entry.fumble = group._count._all;
    counts.set(key, entry);
  }
  return counts;
}

/**
 * Lists a user's characters in every campaign, current and past (the "Your
 * character" block of each campaign card).
 *
 * @param {string} userId - Id of the player.
 * @returns {Promise<CharacterRow[]>} Their characters, active first, then newest first.
 */
export async function listCharactersOfUser(userId: string): Promise<CharacterRow[]> {
  const rows = await prisma.character.findMany({
    where: { userId },
    orderBy: [{ status: "asc" }, { startedAt: "desc" }],
    select: CHARACTER_SELECT,
  });
  return rows.map(toCharacterRow);
}

/**
 * Creates a player's character. The player must be a member and not a DM of
 * the campaign; the actor must be that player or a DM. A player has at most one
 * active character: without `close` an existing active one is an error; with
 * `close` (a change of character) the active one is closed first with that
 * ending, epitaph and end date, and kept as history. `startedMonth` ("YYYY-MM", not
 * in the future) says since when the new character is at the table; left out, it is
 * now. With `assignPrevious`, the player's entries in the campaign that have no character move to the new one in
 * the same transaction. All under the campaign lock.
 *
 * @param {string} campaignId - Id of the campaign.
 * @param {string} actorId - User making the change (audit and permission).
 * @param {CharacterCreateInput} input - Validated payload.
 * @returns {Promise<CharacterMutationResult>} The new character's id, or an error key.
 */
export async function createCharacter(
  campaignId: string,
  actorId: string,
  input: CharacterCreateInput,
): Promise<CharacterMutationResult> {
  const result = await underCampaignLock(campaignId, "CHARACTERS/CREATE", async (tx) => {
    const role = await getCampaignRole(input.userId, campaignId, tx);
    if (role === null) throw new CharacterError("characters.errors.playerNotMember");
    if (role === CampaignRole.DM) throw new CharacterError("characters.errors.dmNoCharacter");
    await assertCanManage(tx, campaignId, actorId, input.userId);

    if (input.startedMonth && isFutureMonth(input.startedMonth, todayIso())) {
      throw new CharacterError("characters.errors.startedFuture");
    }

    const activeId = await getActiveCharacterId(tx, campaignId, input.userId);
    if (input.close) {
      if (!activeId) throw new CharacterError("characters.errors.noActiveCharacter");
      await tx.character.update({
        where: { id: activeId },
        data: { status: input.close.status, epitaph: input.close.epitaph ?? null, endedAt: new Date() },
        select: { id: true },
      });
    } else if (activeId) {
      throw new CharacterError("characters.errors.activeExists");
    }

    const created = await tx.character.create({
      data: {
        campaignId,
        userId: input.userId,
        name: input.name,
        concept: input.concept ?? null,
        ...(input.startedMonth ? { startedAt: monthToStartedAt(input.startedMonth) } : {}),
        createdById: actorId,
      },
      select: { id: true },
    });
    if (input.assignPrevious) {
      await tx.diceEvent.updateMany({
        where: { campaignId, userId: input.userId, characterId: null },
        data: { characterId: created.id },
      });
    }
    return created.id;
  });
  return result.ok ? { ok: true, characterId: result.value } : result;
}

/**
 * Edits a character's name, concept and the month it started in, and its epitaph
 * once it is closed (an active character has none). The month cannot be in the
 * future, nor after the month the character ended. Status and the end date never
 * change here.
 *
 * @param {string} campaignId - Campaign the character must belong to.
 * @param {string} characterId - Id of the character.
 * @param {string} actorId - User making the change (permission).
 * @param {CharacterUpdateInput} input - Validated payload.
 * @returns {Promise<CharacterMutationResult>} The id, or an error key.
 */
export async function updateCharacter(
  campaignId: string,
  characterId: string,
  actorId: string,
  input: CharacterUpdateInput,
): Promise<CharacterMutationResult> {
  const result = await underCampaignLock(campaignId, "CHARACTERS/UPDATE", async (tx) => {
    const character = await tx.character.findFirst({
      where: { id: characterId, campaignId },
      select: { userId: true, status: true, endedAt: true },
    });
    if (!character) throw new CharacterError("characters.errors.notFound");
    await assertCanManage(tx, campaignId, actorId, character.userId);
    if (character.status === "ACTIVE" && input.epitaph) {
      throw new CharacterError("characters.errors.epitaphOnActive");
    }
    if (input.startedMonth) {
      if (isFutureMonth(input.startedMonth, todayIso())) throw new CharacterError("characters.errors.startedFuture");
      const endedMonth = character.endedAt ? startedAtToMonth(character.endedAt, env.APP_TIMEZONE) : null;
      if (endedMonth && isLaterMonth(input.startedMonth, endedMonth)) {
        throw new CharacterError("characters.errors.startedAfterEnd");
      }
    }

    await tx.character.update({
      where: { id: characterId },
      data: {
        name: input.name,
        concept: input.concept ?? null,
        ...(input.startedMonth ? { startedAt: monthToStartedAt(input.startedMonth) } : {}),
        ...(character.status === "ACTIVE" ? {} : { epitaph: input.epitaph ?? null }),
      },
      select: { id: true },
    });
    return characterId;
  });
  return result.ok ? { ok: true, characterId: result.value } : result;
}

/**
 * Gives a character its player's earlier entries in that campaign: only the
 * ones with no character yet (imported ones included), never another
 * character's, never another player's or another campaign's.
 *
 * @param {string} campaignId - Campaign the character must belong to.
 * @param {string} characterId - Id of the character.
 * @param {string} actorId - User making the change (permission).
 * @returns {Promise<AssignEntriesResult>} How many entries moved, or an error key.
 */
export async function assignPreviousEntries(
  campaignId: string,
  characterId: string,
  actorId: string,
): Promise<AssignEntriesResult> {
  const result = await underCampaignLock(campaignId, "CHARACTERS/ASSIGN", async (tx) => {
    const character = await tx.character.findFirst({
      where: { id: characterId, campaignId },
      select: { userId: true },
    });
    if (!character) throw new CharacterError("characters.errors.notFound");
    await assertCanManage(tx, campaignId, actorId, character.userId);

    const { count } = await tx.diceEvent.updateMany({
      where: { campaignId, userId: character.userId, characterId: null },
      data: { characterId },
    });
    return count;
  });
  return result.ok ? { ok: true, count: result.value } : result;
}
