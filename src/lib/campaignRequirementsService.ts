import { Prisma } from "@/generated/prisma/client";
import { CampaignRole } from "@/generated/prisma/enums";
import {
  attendanceOf,
  type Attendance,
  DEFAULT_REQUIREMENTS_WINDOW,
  isOptionalOn,
  resolveRequirementsWindow,
  type AnchorCandidate,
  type RequirementsWindow,
} from "@/lib/campaignRequirements";
import { toIsoDate, toIsoDateIn, toUtcDate } from "@/lib/date";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { lockRow } from "@/lib/rowLock";
import { todayIso } from "@/lib/today";
import type { CampaignRequirementsInput } from "@/lib/validation/campaign";

/** Prisma error code raised when a record to update does not exist. */
const RECORD_NOT_FOUND = "P2025";

/** A player of the campaign as shown in the requirements form. */
export type RequirementsPlayer = {
  userId: string;
  name: string;
  /**
   * Whether the requirements in force need this player — by default, every
   * player who is not always optional.
   */
  required: boolean;
  /** Whether the player is optional for good (roadmap #25.2), set on the players page. */
  alwaysOptional: boolean;
  /** The same two facts as the players tab's selector names them (RW-17). */
  attendance: Attendance;
};

/** A campaign's requirements as the DM edits them (serializable to the client). */
export type CampaignRequirementsView = {
  /** Whether custom requirements are in force, and until which day. */
  window: RequirementsWindow;
  /** The minimum number of players in force, or `null` for none. */
  minPlayers: number | null;
  /** Every player (DMs excluded — they are always required), sorted by name. */
  players: RequirementsPlayer[];
};

/** Result of a requirements mutation. `error` holds an i18n key on failure. */
export type CampaignRequirementsMutationResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Resolves the requirements window of several campaigns at once: which have
 * custom requirements in force and up to which day (see
 * `resolveRequirementsWindow`). Campaigns on the default rule cost nothing;
 * for the rest, a **single** query loads their active sessions dated on or
 * after the day each saved its requirements — the only ones that can anchor
 * them — so callers iterating over many campaigns add one query, not one per
 * campaign.
 *
 * @param {ReadonlyArray<{ id: string; requirementsSetAt: Date | null }>} campaigns -
 *   The campaigns, with when their requirements were saved.
 * @param {Pick<Prisma.TransactionClient, "confirmedSession">} [client] - The transaction to read in, if any.
 * @returns {Promise<Map<string, RequirementsWindow>>} The window of every
 *   campaign passed in, keyed by campaign id.
 */
export async function loadRequirementWindows(
  campaigns: ReadonlyArray<{ id: string; requirementsSetAt: Date | null }>,
  client: Pick<Prisma.TransactionClient, "confirmedSession"> = prisma,
): Promise<Map<string, RequirementsWindow>> {
  const windows = new Map<string, RequirementsWindow>(
    campaigns.map((campaign) => [campaign.id, DEFAULT_REQUIREMENTS_WINDOW]),
  );

  const customised = campaigns.flatMap((campaign) =>
    campaign.requirementsSetAt === null
      ? []
      : [{ id: campaign.id, setAt: campaign.requirementsSetAt }],
  );
  if (customised.length === 0) {
    return windows;
  }

  const sessions = await client.confirmedSession.findMany({
    where: {
      cancelledAt: null,
      OR: customised.map((campaign) => ({
        campaignId: campaign.id,
        date: { gte: toUtcDate(toIsoDateIn(campaign.setAt, env.APP_TIMEZONE)) },
      })),
    },
    select: { campaignId: true, date: true, createdAt: true },
  });

  const sessionsByCampaign = new Map<string, AnchorCandidate[]>();
  for (const session of sessions) {
    const candidate = { date: toIsoDate(session.date), createdAt: session.createdAt };
    const list = sessionsByCampaign.get(session.campaignId);
    if (list) {
      list.push(candidate);
    } else {
      sessionsByCampaign.set(session.campaignId, [candidate]);
    }
  }

  const today = todayIso();
  for (const campaign of customised) {
    windows.set(
      campaign.id,
      resolveRequirementsWindow({
        setAt: campaign.setAt,
        sessions: sessionsByCampaign.get(campaign.id) ?? [],
        today,
        timeZone: env.APP_TIMEZONE,
      }),
    );
  }
  return windows;
}

/**
 * Loads a campaign's requirements for the DM's edit form. Requirements that
 * were never saved, or that expired when their session passed, read as the
 * default: every player required except the always-optional ones (roadmap
 * #25.2), and no minimum — so the form never offers to keep a stale setting.
 *
 * @param {string} campaignId - The campaign whose requirements are read.
 * @returns {Promise<CampaignRequirementsView | null>} The requirements, or
 *   `null` when the campaign does not exist.
 */
export async function getCampaignRequirements(
  campaignId: string,
): Promise<CampaignRequirementsView | null> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      minPlayers: true,
      requirementsSetAt: true,
      players: {
        where: { role: CampaignRole.PLAYER },
        select: {
          userId: true,
          optional: true,
          alwaysOptional: true,
          user: { select: { name: true } },
        },
        orderBy: { user: { name: "asc" } },
      },
    },
  });
  if (!campaign) {
    return null;
  }

  const window =
    (await loadRequirementWindows([campaign])).get(campaign.id) ??
    DEFAULT_REQUIREMENTS_WINDOW;

  return {
    window,
    minPlayers: window.active ? campaign.minPlayers : null,
    players: campaign.players.map((player) => ({
      userId: player.userId,
      name: player.user.name,
      required: !isOptionalOn(player, window.active),
      alwaysOptional: player.alwaysOptional,
      attendance: attendanceOf(player, window.active),
    })),
  };
}

/**
 * Saves a campaign's requirements for its next session: the players listed
 * are required and every other player becomes optional, with an optional
 * minimum number of players. Saving stamps `requirementsSetAt`, which starts
 * the window anew — it runs until the next session confirmed after this save
 * has passed.
 *
 * Refused with an i18n key when an id is not a player of the campaign
 * (`notPlayer`), when the minimum exceeds the number of players
 * (`minTooHigh`), or when nothing would be required at all — no required
 * player and no minimum, so the DM alone would make any day viable
 * (`empty`). Requiring exactly the players who are not always optional
 * (roadmap #25.2), with no minimum, is the default rule, so it is stored as a
 * reset instead of opening a window that changes nothing.
 *
 * Runs under a lock on the campaign row so a player added or removed at the
 * same moment cannot slip between the membership check and the writes.
 *
 * @param {string} campaignId - The campaign being configured.
 * @param {CampaignRequirementsInput} input - The required players and minimum.
 * @returns {Promise<CampaignRequirementsMutationResult>} Success, or an error key.
 */
export async function setCampaignRequirements(
  campaignId: string,
  input: CampaignRequirementsInput,
): Promise<CampaignRequirementsMutationResult> {
  try {
    return await prisma.$transaction(
      async (tx): Promise<CampaignRequirementsMutationResult> => {
        await lockRow(tx, "campaign", campaignId);

        const players = await tx.campaignPlayer.findMany({
          where: { campaignId, role: CampaignRole.PLAYER },
          select: { userId: true, alwaysOptional: true },
        });
        return applyRequirements(tx, campaignId, players, input);
      },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === RECORD_NOT_FOUND
    ) {
      return { ok: false, error: "campaigns.errors.notFound" };
    }

    console.error(
      `[CAMPAIGN_REQUIREMENTS/SET] Failed to save requirements for campaign ${campaignId}:`,
      error,
    );
    return { ok: false, error: "campaigns.errors.unknown" };
  }
}

/**
 * Validates and writes the next session's requirements inside a transaction that already holds the campaign row lock. Nothing
 * is written when it refuses.
 *
 * @param {Prisma.TransactionClient} tx - The transaction to write in.
 * @param {string} campaignId - The campaign.
 * @param {{ userId: string; alwaysOptional: boolean }[]} players - Its players, with the standing flag they will have.
 * @param {CampaignRequirementsInput} input - The required players and minimum.
 * @returns {Promise<CampaignRequirementsMutationResult>} Success, or an error key.
 */
async function applyRequirements(
  tx: Prisma.TransactionClient,
  campaignId: string,
  players: { userId: string; alwaysOptional: boolean }[],
  input: CampaignRequirementsInput,
): Promise<CampaignRequirementsMutationResult> {
  const playerIds = new Set(players.map((player) => player.userId));
  const requiredIds = new Set(input.requiredUserIds);
  const defaultRequiredIds = players
    .filter((player) => !player.alwaysOptional)
    .map((player) => player.userId);

  if ([...requiredIds].some((id) => !playerIds.has(id))) {
    return { ok: false, error: "campaigns.requirements.errors.notPlayer" };
  }
  if (input.minPlayers !== null && input.minPlayers > playerIds.size) {
    return { ok: false, error: "campaigns.requirements.errors.minTooHigh" };
  }
  const isDefaultRule =
    input.minPlayers === null &&
    requiredIds.size === defaultRequiredIds.length &&
    defaultRequiredIds.every((id) => requiredIds.has(id));
  if (isDefaultRule) {
    await clearRequirements(tx, campaignId);
    return { ok: true };
  }
  if (requiredIds.size === 0 && input.minPlayers === null) {
    return { ok: false, error: "campaigns.requirements.errors.empty" };
  }

  const optionalIds = [...playerIds].filter((id) => !requiredIds.has(id));
  await tx.campaignPlayer.updateMany({
    where: { campaignId, userId: { notIn: optionalIds } },
    data: { optional: false },
  });
  await tx.campaignPlayer.updateMany({
    where: { campaignId, userId: { in: optionalIds } },
    data: { optional: true },
  });
  await tx.campaign.update({
    where: { id: campaignId },
    data: { minPlayers: input.minPlayers, requirementsSetAt: new Date() },
    select: { id: true },
  });

  return { ok: true };
}

/**
 * Sets one player's attendance from the players tab (RW-17): the standing "always optional" flag and whether the next session
 * needs them, keeping everyone else and the minimum as they are. Choosing back the default rule closes the window by itself.
 * Under the campaign row lock.
 *
 * @param {string} campaignId - The campaign.
 * @param {string} userId - The player.
 * @param {Attendance} attendance - The state chosen.
 * @returns {Promise<CampaignRequirementsMutationResult>} Success, or an error key (`notMember`, `notPlayer`,
 *   `lastRequired`, `empty`, `campaigns.errors.unknown`).
 */
export async function setPlayerAttendance(
  campaignId: string,
  userId: string,
  attendance: Attendance,
): Promise<CampaignRequirementsMutationResult> {
  try {
    return await prisma.$transaction(async (tx): Promise<CampaignRequirementsMutationResult> => {
      await lockRow(tx, "campaign", campaignId);

      const campaign = await tx.campaign.findUnique({
        where: { id: campaignId },
        select: {
          id: true,
          minPlayers: true,
          requirementsSetAt: true,
          players: { select: { userId: true, role: true, optional: true, alwaysOptional: true } },
        },
      });
      const target = campaign?.players.find((player) => player.userId === userId);
      if (!campaign || !target) {
        return { ok: false, error: "campaigns.players.errors.notMember" };
      }
      if (target.role !== CampaignRole.PLAYER) {
        return { ok: false, error: "campaigns.players.errors.notPlayer" };
      }

      const players = campaign.players.filter((player) => player.role === CampaignRole.PLAYER);
      const alwaysOptional = attendance === "ALWAYS_OPTIONAL" || attendance === "REQUIRED_ONCE";
      if (alwaysOptional && !players.some((player) => player.userId !== userId && !player.alwaysOptional)) {
        return { ok: false, error: "campaigns.players.errors.lastRequired" };
      }

      const window =
        (await loadRequirementWindows([campaign], tx)).get(campaign.id) ?? DEFAULT_REQUIREMENTS_WINDOW;
      const required = attendance === "REQUIRED" || attendance === "REQUIRED_ONCE";
      const result = await applyRequirements(
        tx,
        campaignId,
        players.map((player) => (player.userId === userId ? { userId, alwaysOptional } : player)),
        {
          requiredUserIds: players
            .filter((player) => (player.userId === userId ? required : !isOptionalOn(player, window.active)))
            .map((player) => player.userId),
          minPlayers: window.active ? campaign.minPlayers : null,
        },
      );

      if (result.ok && alwaysOptional !== target.alwaysOptional) {
        await tx.campaignPlayer.update({
          where: { campaignId_userId: { campaignId, userId } },
          data: { alwaysOptional },
          select: { campaignId: true },
        });
      }
      return result;
    });
  } catch (error) {
    console.error(
      `[CAMPAIGN_REQUIREMENTS/ATTENDANCE] Failed to update player ${userId} in campaign ${campaignId}:`,
      error,
    );
    return { ok: false, error: "campaigns.errors.unknown" };
  }
}

/**
 * Puts a campaign back on the default rule: every member required, no
 * minimum, no window.
 *
 * @param {Prisma.TransactionClient} tx - The transaction to write in.
 * @param {string} campaignId - The campaign to reset.
 */
async function clearRequirements(
  tx: Prisma.TransactionClient,
  campaignId: string,
): Promise<void> {
  await tx.campaignPlayer.updateMany({
    where: { campaignId, optional: true },
    data: { optional: false },
  });
  await tx.campaign.update({
    where: { id: campaignId },
    data: { minPlayers: null, requirementsSetAt: null },
    select: { id: true },
  });
}

/**
 * Resets a campaign's requirements to the default rule (every member
 * required, no minimum) before they would expire on their own.
 *
 * @param {string} campaignId - The campaign to reset.
 * @returns {Promise<CampaignRequirementsMutationResult>} Success, or an error key.
 */
export async function resetCampaignRequirements(
  campaignId: string,
): Promise<CampaignRequirementsMutationResult> {
  try {
    await prisma.$transaction(async (tx) => {
      await lockRow(tx, "campaign", campaignId);
      await clearRequirements(tx, campaignId);
    });
    return { ok: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === RECORD_NOT_FOUND
    ) {
      return { ok: false, error: "campaigns.errors.notFound" };
    }

    console.error(
      `[CAMPAIGN_REQUIREMENTS/RESET] Failed to reset requirements for campaign ${campaignId}:`,
      error,
    );
    return { ok: false, error: "campaigns.errors.unknown" };
  }
}
