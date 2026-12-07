import { Prisma } from "@/generated/prisma/client";
import type { CampaignRole, CharacterStatus, DiceEventKind, SkillCategory } from "@/generated/prisma/enums";
import {
  countUnassignedEntriesByPlayer,
  getActiveCharacterId,
  pairKey,
  type UnassignedEntryCount,
} from "@/lib/characterService";
import { toIsoDate, toUtcDate } from "@/lib/date";
import { hidesRollsOf } from "@/lib/diceVisibility";
import { prisma } from "@/lib/prisma";
import { nowStamp, todayIso } from "@/lib/today";
import type {
  DiceEventCreateInput,
  DiceEventFilters,
  DiceEventInput,
} from "@/lib/validation/diceEvent";

/** Prisma error code raised when a record to update/delete does not exist. */
const RECORD_NOT_FOUND = "P2025";

/** Upper bound on the entries the table view loads in one go (far above any real log). */
const TABLE_ENTRY_LIMIT = 5000;

/** An entry of a system's catalogue, as the UI needs it (both names; the UI picks the locale). */
export type DiceEventSkill = {
  id: string;
  key: string;
  category: SkillCategory;
  nameEs: string;
  nameEn: string;
  allowsDetail: boolean;
  /** True for the "Custom" entries: the detail is the point, so it is mandatory. */
  requiresDetail: boolean;
};

/** Columns read for a catalogue entry. */
const SKILL_SELECT = {
  id: true,
  key: true,
  category: true,
  nameEs: true,
  nameEn: true,
  allowsDetail: true,
  requiresDetail: true,
} satisfies Prisma.SystemSkillSelect;

/** One row of the critical/fumble log, ready for the UI. */
export type DiceEventRow = {
  id: string;
  campaignId: string;
  campaignName: string;
  campaignTag: string;
  campaignColorSlot: number;
  userId: string;
  userName: string;
  /** The character who rolled it, or `null` (DMs, no character yet, unassigned imports). */
  character: { id: string; name: string; status: CharacterStatus } | null;
  kind: DiceEventKind;
  skill: DiceEventSkill;
  /** Short free text for entries that allow it (a Lore's "GUILD"), or `null`. */
  detail: string | null;
  /** The text the Excel wrote, for imported entries; `null` for the ones logged in the app. */
  originalText: string | null;
  /** The importer's remark about how the entry was read, or `null`. */
  note: string | null;
  /** "YYYY-MM-DD". */
  date: string;
  /** "HH:MM" or `null`. */
  time: string | null;
  arc: { id: string; number: number; name: string | null } | null;
  sessionId: string | null;
  createdByName: string;
};

/** A page of the log plus the total matching the filters. */
export type DiceEventPage = {
  items: DiceEventRow[];
  total: number;
  page: number;
  pageSize: number;
};

/** A campaign the viewer belongs to, with what the log form and filters need. */
export type DiceEventCampaignContext = {
  id: string;
  name: string;
  tag: string;
  colorSlot: number;
  /** Whether the campaign shows the DMs' own entries. When `false`, `members` has no DMs. */
  showDmRolls: boolean;
  /** Whether the viewer is a DM here (may manage any player's character). */
  viewerIsDm: boolean;
  /** An archived campaign's log is read-only in the interface (RW-15): nothing is logged, edited or deleted. */
  archived: boolean;
  members: {
    userId: string;
    name: string;
    role: CampaignRole;
    /** The member's active character, or `null` (always for DMs). */
    character: { id: string; name: string; concept: string | null } | null;
    /** Their entries in this campaign with no character yet. */
    unassigned: UnassignedEntryCount;
  }[];
  arcs: { id: string; number: number; name: string | null }[];
  /** The campaign's system, or `null` while a DM has not picked one (nothing can be logged then). */
  system: { id: string; key: string; name: string } | null;
  /** The system's active catalogue, in its own order. Empty without a system. */
  skills: DiceEventSkill[];
  /** Each player's most logged skill here (skill id by user id), which the form offers first. Filled by the log. */
  suggested?: Record<string, string>;
};

/** Result of a mutation. `error` holds an i18n key on failure. */
export type DiceEventMutationResult =
  | { ok: true; eventId: string }
  | { ok: false; error: string };

/** Columns read for a log row. */
const ROW_SELECT = {
  id: true,
  campaignId: true,
  userId: true,
  kind: true,
  skill: { select: SKILL_SELECT },
  detail: true,
  originalText: true,
  note: true,
  date: true,
  time: true,
  sessionId: true,
  campaign: { select: { name: true, tag: true, colorSlot: true } },
  user: { select: { name: true } },
  character: { select: { id: true, name: true, status: true } },
  createdBy: { select: { name: true } },
  arc: { select: { id: true, number: true, name: true } },
} satisfies Prisma.DiceEventSelect;

/**
 * Builds the `where` of a log query: only campaigns the viewer belongs to, plus
 * the optional filters, and leaving out the entries of a campaign's DMs when
 * that campaign does not show them (`showDmRolls` off). Those exclusions are
 * (campaign, DM) pairs read first, so counts and pages stay exact; the entries
 * themselves are never deleted, only left out. This is `hidesRollsOf`
 * (diceVisibility.ts) written as a Prisma `where`: keep the two in step.
 *
 * @param {string} viewerId - Id of the signed-in user.
 * @param {DiceEventFilters} filters - Optional campaign/player/kind/arc filters.
 * @returns {Promise<Prisma.DiceEventWhereInput>} The `where` clause.
 */
async function buildWhere(viewerId: string, filters: DiceEventFilters): Promise<Prisma.DiceEventWhereInput> {
  const hiddenDms = await prisma.campaignPlayer.findMany({
    where: {
      role: "DM",
      campaign: {
        showDmRolls: false,
        players: { some: { userId: viewerId } },
        ...(filters.campaignId ? { id: filters.campaignId } : {}),
      },
    },
    select: { campaignId: true, userId: true },
  });

  return {
    campaign: { players: { some: { userId: viewerId } } },
    ...(hiddenDms.length > 0
      ? { NOT: { OR: hiddenDms.map((pair) => ({ campaignId: pair.campaignId, userId: pair.userId })) } }
      : {}),
    ...(filters.campaignId ? { campaignId: filters.campaignId } : {}),
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.kind ? { kind: filters.kind } : {}),
    ...(filters.arcId ? { arcId: filters.arcId } : {}),
    ...(filters.characterId ? { characterId: filters.characterId } : {}),
  };
}

/**
 * Flattens a database row into the shape the UI uses.
 *
 * @param {Prisma.DiceEventGetPayload<{ select: typeof ROW_SELECT }>} row - The row as read.
 * @returns {DiceEventRow} The UI row.
 */
function toRow(row: Prisma.DiceEventGetPayload<{ select: typeof ROW_SELECT }>): DiceEventRow {
  return {
    id: row.id,
    campaignId: row.campaignId,
    campaignName: row.campaign.name,
    campaignTag: row.campaign.tag,
    campaignColorSlot: row.campaign.colorSlot,
    userId: row.userId,
    userName: row.user.name,
    character: row.character,
    kind: row.kind,
    skill: row.skill,
    detail: row.detail,
    originalText: row.originalText,
    note: row.note,
    date: toIsoDate(row.date),
    time: row.time,
    arc: row.arc,
    sessionId: row.sessionId,
    createdByName: row.createdBy.name,
  };
}

/**
 * Lists the log entries the viewer may see: those of any campaign they belong
 * to (any member sees everything in their campaigns). Used by the global
 * `/rolls` page and, with `campaignId`, by a campaign's tab. A `campaignId` the
 * viewer does not belong to simply matches nothing. Newest first.
 *
 * @param {string} viewerId - Id of the signed-in user.
 * @param {DiceEventFilters} filters - Optional campaign/player/kind/arc filters and paging.
 * @returns {Promise<DiceEventPage>} The requested page and the total count.
 */
export async function listDiceEvents(
  viewerId: string,
  filters: DiceEventFilters,
): Promise<DiceEventPage> {
  const where = await buildWhere(viewerId, filters);

  const [total, rows] = await Promise.all([
    prisma.diceEvent.count({ where }),
    prisma.diceEvent.findMany({
      where,
      orderBy: [{ date: "desc" }, { time: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
      select: ROW_SELECT,
    }),
  ]);

  return {
    items: rows.map(toRow),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
  };
}

/**
 * Lists every entry matching the filters, oldest first, with no paging: «La
 * mesa» needs the whole log so its counts are complete. Capped far
 * above any real log as a guard. `page` and `pageSize` in the filters are
 * ignored.
 *
 * @param {string} viewerId - Id of the signed-in user.
 * @param {DiceEventFilters} filters - Optional campaign/player/kind/arc filters.
 * @returns {Promise<DiceEventRow[]>} The matching entries, chronologically.
 */
export async function listAllDiceEvents(
  viewerId: string,
  filters: DiceEventFilters,
): Promise<DiceEventRow[]> {
  const rows = await prisma.diceEvent.findMany({
    where: await buildWhere(viewerId, filters),
    orderBy: [{ date: "asc" }, { time: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    take: TABLE_ENTRY_LIMIT,
    select: ROW_SELECT,
  });
  return rows.map(toRow);
}

/**
 * Lists the campaigns the viewer belongs to with their members, arcs, system
 * and the system's active catalogue: the options of the log form and filters.
 * Campaigns by name, members by name, arcs and catalogue in order.
 *
 * @param {string} viewerId - Id of the signed-in user.
 * @returns {Promise<DiceEventCampaignContext[]>} The viewer's campaigns.
 */
export async function listDiceEventContext(
  viewerId: string,
): Promise<DiceEventCampaignContext[]> {
  const campaigns = await prisma.campaign.findMany({
    where: { players: { some: { userId: viewerId } } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      tag: true,
      colorSlot: true,
      showDmRolls: true,
      archivedAt: true,
      players: {
        select: { role: true, user: { select: { id: true, name: true } } },
        orderBy: { user: { name: "asc" } },
      },
      characters: {
        where: { status: "ACTIVE" },
        select: { id: true, userId: true, name: true, concept: true },
      },
      arcs: {
        select: { id: true, number: true, name: true },
        orderBy: { number: "asc" },
      },
      system: {
        select: {
          id: true,
          key: true,
          name: true,
          skills: { where: { active: true }, orderBy: { sortOrder: "asc" }, select: SKILL_SELECT },
        },
      },
    },
  });

  const unassigned = await countUnassignedEntriesByPlayer({ campaignId: campaigns.map((c) => c.id) });

  return campaigns.map((campaign) => ({
    id: campaign.id,
    name: campaign.name,
    tag: campaign.tag,
    colorSlot: campaign.colorSlot,
    showDmRolls: campaign.showDmRolls,
    archived: campaign.archivedAt !== null,
    viewerIsDm: campaign.players.some((p) => p.user.id === viewerId && p.role === "DM"),
    // With the option off the DMs are not offered anywhere (table columns, filter, form).
    members: campaign.players
      .filter((player) => !hidesRollsOf(campaign, player.role))
      .map((player) => {
        const character = campaign.characters.find((c) => c.userId === player.user.id);
        return {
          userId: player.user.id,
          name: player.user.name,
          role: player.role,
          character: character ? { id: character.id, name: character.name, concept: character.concept } : null,
          unassigned: unassigned.get(pairKey(campaign.id, player.user.id)) ?? { critical: 0, fumble: 0 },
        };
      }),
    arcs: campaign.arcs,
    system: campaign.system
      ? { id: campaign.system.id, key: campaign.system.key, name: campaign.system.name }
      : null,
    skills: campaign.system?.skills ?? [],
  }));
}

/**
 * Returns the campaign an event belongs to, so a route can authorise the
 * caller against that campaign before touching the event.
 *
 * @param {string} eventId - Id of the event.
 * @returns {Promise<string | null>} The campaign id, or `null` when it does not exist.
 */
export async function getDiceEventCampaignId(eventId: string): Promise<string | null> {
  const event = await prisma.diceEvent.findUnique({
    where: { id: eventId },
    select: { campaignId: true },
  });
  return event?.campaignId ?? null;
}

/**
 * Checks everything an input references: the campaign has a system, the player is
 * not a DM of a campaign that does not log DMs' rolls, and the
 * chosen catalogue entry belongs to it (and is still offered, unless the event
 * already uses it), `detail` only comes with an entry that allows it and always
 * with one that requires it, the player
 * belongs to the campaign, the date (when one is being set) is not in the
 * future, and the optional arc and session belong to the same campaign. Returns
 * the i18n error key of the first failure.
 *
 * @param {string} campaignId - Campaign the event belongs to.
 * @param {DiceEventCreateInput & { date?: string }} input - Validated payload.
 * @param {string | null} [currentSkillId] - The entry the event being edited already
 *   uses; keeping it is allowed even once it has been deactivated.
 * @returns {Promise<string | null>} An error key, or `null` when all is fine.
 */
async function checkReferences(
  campaignId: string,
  input: DiceEventCreateInput & { date?: string },
  currentSkillId: string | null = null,
): Promise<string | null> {
  if (input.date !== undefined && input.date > todayIso()) {
    return "diceEvents.errors.futureDate";
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { systemId: true, showDmRolls: true },
  });
  if (!campaign?.systemId) {
    return "diceEvents.errors.noSystem";
  }
  const skill = await prisma.systemSkill.findFirst({
    where: { id: input.skillId, systemId: campaign.systemId },
    select: { active: true, allowsDetail: true, requiresDetail: true },
  });
  if (!skill || (!skill.active && input.skillId !== currentSkillId)) {
    return "diceEvents.errors.skillNotFound";
  }
  if (input.detail && !skill.allowsDetail) {
    return "diceEvents.errors.detailNotAllowed";
  }
  if (skill.requiresDetail && !input.detail) {
    return "diceEvents.errors.detailRequired";
  }

  const member = await prisma.campaignPlayer.findUnique({
    where: { campaignId_userId: { campaignId, userId: input.userId } },
    select: { userId: true, role: true },
  });
  if (!member) {
    return "diceEvents.errors.playerNotMember";
  }
  if (hidesRollsOf(campaign, member.role)) {
    return "diceEvents.errors.dmHidden";
  }

  if (input.arcId) {
    const arc = await prisma.campaignArc.findFirst({
      where: { id: input.arcId, campaignId },
      select: { id: true },
    });
    if (!arc) {
      return "diceEvents.errors.arcNotFound";
    }
  }

  if (input.sessionId) {
    const session = await prisma.confirmedSession.findFirst({
      where: { id: input.sessionId, campaignId },
      select: { id: true },
    });
    if (!session) {
      return "diceEvents.errors.sessionNotFound";
    }
  }

  return null;
}

/**
 * Records a critical or fumble, stamped with the current date and time in the
 * app's timezone (nobody types them), and credited to the player's active
 * character, if they have one. Any member of the campaign may record one for any
 * member (the caller has already checked the actor's membership).
 *
 * @param {string} campaignId - Campaign the event belongs to.
 * @param {string} actorId - User typing it in (audit).
 * @param {DiceEventCreateInput} input - Validated payload.
 * @returns {Promise<DiceEventMutationResult>} The new id, or an error key.
 */
export async function createDiceEvent(
  campaignId: string,
  actorId: string,
  input: DiceEventCreateInput,
): Promise<DiceEventMutationResult> {
  try {
    const invalid = await checkReferences(campaignId, input);
    if (invalid) {
      return { ok: false, error: invalid };
    }

    const stamp = nowStamp();
    const characterId = await getActiveCharacterId(prisma, campaignId, input.userId);
    const created = await prisma.diceEvent.create({
      data: {
        campaignId,
        userId: input.userId,
        characterId,
        kind: input.kind,
        skillId: input.skillId,
        detail: input.detail ?? null,
        date: toUtcDate(stamp.date),
        time: stamp.time,
        arcId: input.arcId ?? null,
        sessionId: input.sessionId ?? null,
        createdById: actorId,
      },
      select: { id: true },
    });
    return { ok: true, eventId: created.id };
  } catch (error) {
    console.error("[DICE_EVENTS/CREATE] Failed to create event:", error);
    return { ok: false, error: "diceEvents.errors.unknown" };
  }
}

/**
 * Replaces an event's editable fields (full replace). The campaign never
 * changes, and the audit `createdById` keeps the original author. The character
 * stays as it was unless the player changes: then it becomes the new player's
 * active character (or none), so an entry never points at someone else's character.
 *
 * @param {string} eventId - Id of the event.
 * @param {string} campaignId - Campaign the event belongs to (already resolved by the caller).
 * @param {DiceEventInput} input - Validated payload.
 * @returns {Promise<DiceEventMutationResult>} The id, or an error key.
 */
export async function updateDiceEvent(
  eventId: string,
  campaignId: string,
  input: DiceEventInput,
): Promise<DiceEventMutationResult> {
  try {
    const current = await prisma.diceEvent.findUnique({
      where: { id: eventId },
      select: { skillId: true, userId: true },
    });
    if (!current) {
      return { ok: false, error: "diceEvents.errors.notFound" };
    }

    const invalid = await checkReferences(campaignId, input, current.skillId);
    if (invalid) {
      return { ok: false, error: invalid };
    }

    const characterChange =
      input.userId === current.userId
        ? {}
        : { characterId: await getActiveCharacterId(prisma, campaignId, input.userId) };

    await prisma.diceEvent.update({
      where: { id: eventId },
      data: {
        userId: input.userId,
        ...characterChange,
        kind: input.kind,
        skillId: input.skillId,
        detail: input.detail ?? null,
        date: toUtcDate(input.date),
        time: input.time ?? null,
        arcId: input.arcId ?? null,
        sessionId: input.sessionId ?? null,
      },
      select: { id: true },
    });
    return { ok: true, eventId };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === RECORD_NOT_FOUND
    ) {
      return { ok: false, error: "diceEvents.errors.notFound" };
    }
    console.error("[DICE_EVENTS/UPDATE] Failed to update event:", error);
    return { ok: false, error: "diceEvents.errors.unknown" };
  }
}

/**
 * Deletes an event.
 *
 * @param {string} eventId - Id of the event.
 * @returns {Promise<DiceEventMutationResult>} The id, or an error key.
 */
export async function deleteDiceEvent(eventId: string): Promise<DiceEventMutationResult> {
  try {
    await prisma.diceEvent.delete({ where: { id: eventId }, select: { id: true } });
    return { ok: true, eventId };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === RECORD_NOT_FOUND
    ) {
      return { ok: false, error: "diceEvents.errors.notFound" };
    }
    console.error("[DICE_EVENTS/DELETE] Failed to delete event:", error);
    return { ok: false, error: "diceEvents.errors.unknown" };
  }
}
