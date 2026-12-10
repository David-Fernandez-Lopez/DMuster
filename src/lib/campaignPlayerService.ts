import { Prisma } from "@/generated/prisma/client";
import { CampaignRole, CharacterStatus } from "@/generated/prisma/enums";
import { toUtcDate } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { lockRow } from "@/lib/rowLock";
import { todayIso } from "@/lib/today";

/** Prisma error code raised when a record to update/delete does not exist. */
const RECORD_NOT_FOUND = "P2025";

/** Prisma error code raised on a unique-constraint violation. */
const UNIQUE_VIOLATION = "P2002";

/** Prisma error code raised on a foreign-key-constraint violation. */
const FOREIGN_KEY_VIOLATION = "P2003";

/** A campaign member: the user's identity plus their role in that campaign. */
export type CampaignMember = {
  userId: string;
  name: string;
  /** The letters the person chose for their avatar, or `null` for the name's first letter (RW-32). */
  initials: string | null;
  role: CampaignRole;
  /** Whether the player is optional for good (roadmap #25.2); always `false` for DMs. */
  alwaysOptional: boolean;
};

/** A registered user eligible to be added to a campaign. */
export type AssignableUser = {
  id: string;
  name: string;
};

/** Result of a membership mutation. `error` holds an i18n key on failure. */
export type CampaignPlayerMutationResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Lists the members of a campaign with their per-campaign role, ordered by
 * name (the design shows members alphabetically). Used by the DM management
 * page to render the current roster.
 *
 * @param {string} campaignId - Id of the campaign whose members are listed.
 * @returns {Promise<CampaignMember[]>} The campaign's members.
 */
export async function listCampaignMembers(
  campaignId: string,
): Promise<CampaignMember[]> {
  const memberships = await prisma.campaignPlayer.findMany({
    where: { campaignId },
    select: {
      role: true,
      alwaysOptional: true,
      user: { select: { id: true, name: true, initials: true } },
    },
    orderBy: { user: { name: "asc" } },
  });

  return memberships.map((membership) => ({
    userId: membership.user.id,
    name: membership.user.name,
    initials: membership.user.initials,
    role: membership.role,
    alwaysOptional: membership.role === CampaignRole.PLAYER && membership.alwaysOptional,
  }));
}

/**
 * Lists registered users who are not yet members of the campaign, so the DM's
 * picker only offers users that can actually be added, ordered by name.
 *
 * @param {string} campaignId - Id of the campaign to exclude members of.
 * @returns {Promise<AssignableUser[]>} Users not in the campaign.
 */
export async function listAssignableUsers(
  campaignId: string,
): Promise<AssignableUser[]> {
  const users = await prisma.user.findMany({
    where: { campaigns: { none: { campaignId } } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return users;
}

/**
 * Adds a user to a campaign as a player. Duplicate membership (composite PK)
 * and an unknown user (foreign key) surface as friendly i18n error keys rather
 * than throwing. The role is always `PLAYER`; promoting to DM is out of scope.
 *
 * @param {string} campaignId - Id of the campaign to add the user to.
 * @param {string} userId - Id of the user being added.
 * @returns {Promise<CampaignPlayerMutationResult>} Success, or an error key.
 */
export async function addPlayerToCampaign(
  campaignId: string,
  userId: string,
): Promise<CampaignPlayerMutationResult> {
  try {
    await prisma.campaignPlayer.create({
      data: { campaignId, userId, role: CampaignRole.PLAYER },
      select: { campaignId: true },
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === UNIQUE_VIOLATION) {
        return { ok: false, error: "campaigns.players.errors.alreadyMember" };
      }
      if (error.code === FOREIGN_KEY_VIOLATION) {
        return { ok: false, error: "campaigns.players.errors.userNotFound" };
      }
    }

    console.error("[CAMPAIGN_PLAYERS/ADD] Failed to add player:", error);
    return { ok: false, error: "campaigns.errors.unknown" };
  }
}

/**
 * Marks a player of a campaign as always optional, or clears it (roadmap
 * #25.2): a player who comes and goes, whose answer should never block the
 * campaign on its own. Unlike the next-session requirements, it never expires.
 *
 * The next-session flag (`optional`) is written along with it, so the DM's
 * latest action also wins while next-session requirements are in force; when
 * they are not, that flag is ignored anyway.
 *
 * Refused for a non-member (`notMember`), for a DM — DMs are always required
 * (`notPlayer`) — and when it would leave no player required at all, so the DM
 * alone would make any day viable (`lastRequired`). Runs under a lock on the
 * campaign row, because that last guard counts sibling rows: two DMs marking
 * the last two required players at once would otherwise each see the other
 * still required.
 *
 * @param {string} campaignId - The campaign the player belongs to.
 * @param {string} userId - The player being marked.
 * @param {boolean} alwaysOptional - Whether the player is optional for good.
 * @returns {Promise<CampaignPlayerMutationResult>} Success, or an error key.
 */
export async function setPlayerAlwaysOptional(
  campaignId: string,
  userId: string,
  alwaysOptional: boolean,
): Promise<CampaignPlayerMutationResult> {
  try {
    return await prisma.$transaction(
      async (tx): Promise<CampaignPlayerMutationResult> => {
        await lockRow(tx, "campaign", campaignId);

        const membership = await tx.campaignPlayer.findUnique({
          where: { campaignId_userId: { campaignId, userId } },
          select: { role: true },
        });
        if (!membership) {
          return { ok: false, error: "campaigns.players.errors.notMember" };
        }
        if (membership.role !== CampaignRole.PLAYER) {
          return { ok: false, error: "campaigns.players.errors.notPlayer" };
        }

        if (alwaysOptional) {
          const othersRequired = await tx.campaignPlayer.count({
            where: {
              campaignId,
              role: CampaignRole.PLAYER,
              alwaysOptional: false,
              userId: { not: userId },
            },
          });
          if (othersRequired === 0) {
            return { ok: false, error: "campaigns.players.errors.lastRequired" };
          }
        }

        await tx.campaignPlayer.update({
          where: { campaignId_userId: { campaignId, userId } },
          data: { alwaysOptional, optional: alwaysOptional },
          select: { campaignId: true },
        });
        return { ok: true };
      },
    );
  } catch (error) {
    console.error(
      `[CAMPAIGN_PLAYERS/ALWAYS_OPTIONAL] Failed to update player ${userId} in campaign ${campaignId}:`,
      error,
    );
    return { ok: false, error: "campaigns.errors.unknown" };
  }
}

/**
 * Changes a member's role in a campaign (RW-17), under the campaign row lock. The last DM cannot step down. A DM has no
 * character and is not counted by the next session's requirements, so promoting a player retires their active character,
 * clears their optional flags and lowers a minimum that no longer fits (with no players left, the requirements go).
 *
 * @param {string} campaignId - The campaign.
 * @param {string} userId - The member.
 * @param {CampaignRole} role - The role they should hold.
 * @returns {Promise<CampaignPlayerMutationResult>} Success, or an error key (`notMember` / `lastDm` /
 *   `campaigns.errors.unknown`).
 */
export async function changeMemberRole(
  campaignId: string,
  userId: string,
  role: CampaignRole,
): Promise<CampaignPlayerMutationResult> {
  try {
    return await prisma.$transaction(async (tx): Promise<CampaignPlayerMutationResult> => {
      await lockRow(tx, "campaign", campaignId);

      const membership = await tx.campaignPlayer.findUnique({
        where: { campaignId_userId: { campaignId, userId } },
        select: { role: true },
      });
      if (!membership) {
        return { ok: false, error: "campaigns.players.errors.notMember" };
      }
      if (membership.role === role) {
        return { ok: true };
      }
      if (membership.role === CampaignRole.DM) {
        const dmCount = await tx.campaignPlayer.count({ where: { campaignId, role: CampaignRole.DM } });
        if (dmCount <= 1) {
          return { ok: false, error: "campaigns.players.errors.lastDm" };
        }
      }

      await tx.campaignPlayer.update({
        where: { campaignId_userId: { campaignId, userId } },
        data: { role, optional: false, alwaysOptional: false },
        select: { campaignId: true },
      });

      if (role === CampaignRole.DM) {
        await tx.character.updateMany({
          where: { campaignId, userId, status: CharacterStatus.ACTIVE },
          data: { status: CharacterStatus.RETIRED, endedAt: new Date() },
        });
        const players = await tx.campaignPlayer.count({ where: { campaignId, role: CampaignRole.PLAYER } });
        await tx.campaign.updateMany({
          where: { id: campaignId, minPlayers: { gt: players } },
          data: players > 0 ? { minPlayers: players } : { minPlayers: null, requirementsSetAt: null },
        });
      }
      return { ok: true };
    });
  } catch (error) {
    console.error(`[CAMPAIGN_PLAYERS/ROLE] Failed to change the role of ${userId} in campaign ${campaignId}:`, error);
    return { ok: false, error: "campaigns.errors.unknown" };
  }
}

/**
 * Removes a user from a campaign. Refuses to remove the campaign's last DM,
 * which would leave it unmanageable (there is no global admin to recover it).
 * A user who is not a member surfaces as a friendly i18n error key.
 *
 * The whole thing runs under a lock on the campaign row, because the guard is a
 * cross-row invariant that a read cannot hold on its own. Two DMs of the same
 * campaign leaving at the same moment would each count two DMs — each seeing
 * the other, who has not committed yet — and each conclude they were not the
 * last. The campaign ends with nobody able to manage it, and no route back:
 * there is no way to grant the DM role to anyone, so the state is permanent.
 *
 * @param {string} campaignId - Id of the campaign to remove the user from.
 * @param {string} userId - Id of the user being removed.
 * @returns {Promise<CampaignPlayerMutationResult>} Success, or an error key
 *   (`notMember` / `lastDm` / `campaigns.errors.unknown`).
 */
export async function removePlayerFromCampaign(
  campaignId: string,
  userId: string,
): Promise<CampaignPlayerMutationResult> {
  try {
    const outcome = await prisma.$transaction(
      async (tx): Promise<{ ok: false; error: string } | { ok: true }> => {
        await lockRow(tx, "campaign", campaignId);

        const membership = await tx.campaignPlayer.findUnique({
          where: { campaignId_userId: { campaignId, userId } },
          select: { role: true },
        });

        if (!membership) {
          return { ok: false, error: "campaigns.players.errors.notMember" };
        }

        if (membership.role === CampaignRole.DM) {
          const dmCount = await tx.campaignPlayer.count({
            where: { campaignId, role: CampaignRole.DM },
          });
          if (dmCount <= 1) {
            return { ok: false, error: "campaigns.players.errors.lastDm" };
          }
        }

        // Collected before the attendee rows go, since that is what identifies
        // them.
        const affected = await tx.confirmedSession.findMany({
          where: {
            campaignId,
            cancelledAt: null,
            date: { gte: toUtcDate(todayIso()) },
            attendees: { some: { userId } },
          },
          select: { id: true },
        });

        await tx.campaignPlayer.delete({
          where: { campaignId_userId: { campaignId, userId } },
          select: { campaignId: true },
        });

        // Attending a session is a separate row from belonging to the campaign,
        // and leaving used to touch only the second. The person stayed on the
        // attendee list of every future session: their calendar kept receiving
        // updates for a campaign they were no longer in, and everyone else's
        // calendar event kept listing their name. Not residue left behind —
        // a feed that carried on.
        await tx.confirmedSessionAttendee.deleteMany({
          where: { userId, sessionId: { in: affected.map((session) => session.id) } },
        });

        return { ok: true };
      },
    );

    return outcome;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === RECORD_NOT_FOUND
    ) {
      return { ok: false, error: "campaigns.players.errors.notMember" };
    }

    console.error("[CAMPAIGN_PLAYERS/REMOVE] Failed to remove player:", error);
    return { ok: false, error: "campaigns.errors.unknown" };
  }
}
