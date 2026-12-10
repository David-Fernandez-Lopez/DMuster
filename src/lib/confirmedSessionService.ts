import { Prisma } from "@/generated/prisma/client";
import { CampaignRole, type SessionMode } from "@/generated/prisma/enums";
import { getCampaignRole } from "@/lib/authz";
import type { PlayerStatusValue } from "@/lib/calendarService";
import {
  DEFAULT_REQUIREMENTS_WINDOW,
  isOptionalOn,
  requirementsApplyOn,
} from "@/lib/campaignRequirements";
import { loadRequirementWindows } from "@/lib/campaignRequirementsService";
import { isEligible, toIsoDate, toUtcDate } from "@/lib/date";
import { todayIso } from "@/lib/today";
import { listHolidays } from "@/lib/holidayService";
import { prisma } from "@/lib/prisma";
import { lockRow } from "@/lib/rowLock";
import {
  buildBusyIndex,
  type BusySession,
  findBusySession,
  findConflictingSessions,
  type SessionAttendance,
  type SessionConflict,
} from "@/lib/sessionConflict";
import { canRemoveAttendee, canSelfJoin } from "@/lib/sessionRules";
import {
  computeCampaignViability,
  isAvailableResponse,
  isViable,
  resolveMemberAvailability,
  type Viability,
} from "@/lib/viability";

/** Prisma error code raised on a unique-constraint violation. */
const UNIQUE_VIOLATION = "P2002";

/**
 * Where-clause fragment selecting only active (non-cancelled) sessions.
 * Spread into every read below so no query can forget to hide cancelled rows
 * — they exist only for history (Phase 2 statistics, #23's event cleanup) and
 * must never leak into the calendar, the upcoming list or the conflict check.
 */
export const ACTIVE_SESSION = { cancelledAt: null } as const;

/** A confirmed session as consumed by the calendar and the day modal. */
export type ConfirmedSessionDto = {
  id: string;
  campaignId: string;
  campaignName: string;
  campaignTag: string;
  /** Palette slot of the campaign's colour. */
  campaignColorSlot: number;
  /** The session's calendar day, "YYYY-MM-DD". */
  date: string;
  /** "HH:MM" local wall time, or `null` for an all-day session. */
  startTime: string | null;
  /** Only meaningful together with `startTime`. */
  durationMinutes: number | null;
  /** How it is played, when the DM said (RW-30). */
  mode: SessionMode | null;
  /** Where it is played (free text, one line), when the DM said (RW-30). */
  location: string | null;
};

/** The how-and-where of a session, as the confirm and edit forms send it. */
export type SessionPlaceInput = { mode: SessionMode | null; location: string | null };

/** One member of a campaign, as shown in a session's attendee list. */
export type SessionMemberDto = {
  userId: string;
  name: string;
  /** The letters the person chose for their avatar, if any (RW-32). */
  initials?: string | null;
  /** Whether this member is a DM of the session's campaign. */
  isDm: boolean;
  /** The member's stored response for the session's day, or `null` if unanswered. */
  status: PlayerStatusValue;
  /**
   * The other campaign whose active session this member already attends that
   * day, when known. Only the calendar computes it; "Próximas partidas" leaves
   * it out, so an absent value means "not computed", not "free".
   */
  busyIn?: BusySession | null;
  /** Their active character's name, when known. Only "Próximas partidas" fills it. */
  character?: string | null;
};

/**
 * A confirmed session enriched with its attendee roster and the viewer's
 * self-join affordance (roadmap #22) — consumed by the day modal and
 * "Próximas partidas".
 */
export type ConfirmedSessionDetailDto = ConfirmedSessionDto & {
  attendees: SessionMemberDto[];
  /** True when the viewer qualifies to self-join this session right now. */
  viewerCanSelfJoin: boolean;
  /**
   * Set only when the viewer would otherwise qualify to self-join but is
   * already an attendee of a different active session the same day — names
   * that campaign so the UI can explain the block inline instead of a
   * disabled button. `null` in every other case (including "hidden").
   */
  viewerSelfJoinBlockedBy: string | null;
};

/** A session on the "Próximas partidas" page: the detail DTO plus the full campaign roster. */
export type UpcomingSessionDto = ConfirmedSessionDetailDto & {
  /** The campaign's role system, if it has one. */
  systemName: string | null;
  /** Whether the requesting user is a DM of this session's campaign. */
  viewerIsDm: boolean;
  /**
   * Every member of the campaign, not just attendees — lets the page render
   * the greyed-out "not attending" section without a second fetch.
   */
  campaignMembers: SessionMemberDto[];
};

/** Result of a session mutation that returns the affected session. */
export type ConfirmedSessionMutationResult =
  | { ok: true; session: ConfirmedSessionDto }
  | { ok: false; error: string; params?: Record<string, string> };

/** Result of cancelling a session (soft delete — no session body to return). */
export type CancelSessionResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

/** Result of an attendee add/remove mutation. */
export type AttendeeMutationResult =
  | { ok: true; sessionId: string; userId: string }
  | { ok: false; error: string; params?: Record<string, string> };

/**
 * An active confirmed session with everything both the calendar and the
 * conflict check need: the DTO fields plus its attendees (ids and names) in the
 * `SessionAttendance` shape that `sessionConflict.ts` consumes.
 */
export type ActiveSessionRecord = ConfirmedSessionDto & SessionAttendance;

/**
 * Lists every active session, across **all** campaigns, within an inclusive
 * date range, ordered by date then start time (MySQL sorts `NULL` first in
 * `ASC`, so all-day sessions lead their day). One batched query backed by the
 * `@@index([date])`; already filtered to active sessions, so `cancelled` is
 * always `false`. It is the single source for everything that has to look past
 * the viewer's own campaigns: the shared-attendee conflict check (a one-day
 * range), the busy members behind the `B` viability tier, and the calendar.
 *
 * @param {string} startIso - Range start, "YYYY-MM-DD" (inclusive).
 * @param {string} endIso - Range end, "YYYY-MM-DD" (inclusive).
 * @returns {Promise<ActiveSessionRecord[]>} Every active session in range.
 */
export async function listActiveSessions(
  startIso: string,
  endIso: string,
): Promise<ActiveSessionRecord[]> {
  const sessions = await prisma.confirmedSession.findMany({
    where: {
      date: { gte: toUtcDate(startIso), lte: toUtcDate(endIso) },
      ...ACTIVE_SESSION,
    },
    select: {
      id: true,
      campaignId: true,
      date: true,
      startTime: true,
      durationMinutes: true,
      mode: true,
      location: true,
      campaign: { select: { name: true, tag: true, colorSlot: true } },
      attendees: { select: { userId: true, user: { select: { name: true } } } },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  return sessions.map((session) => ({
    id: session.id,
    sessionId: session.id,
    campaignId: session.campaignId,
    campaignName: session.campaign.name,
    campaignTag: session.campaign.tag,
    campaignColorSlot: session.campaign.colorSlot,
    date: toIsoDate(session.date),
    startTime: session.startTime,
    durationMinutes: session.durationMinutes,
    mode: session.mode,
    location: session.location,
    cancelled: false,
    attendeeIds: session.attendees.map((attendee) => attendee.userId),
    attendeeNames: Object.fromEntries(
      session.attendees.map((attendee) => [attendee.userId, attendee.user.name]),
    ),
  }));
}

/**
 * Reports which other active sessions on a day would be double-booked by a
 * candidate attendee set — the shared-attendee conflict rule (CLAUDE.md /
 * roadmap #21): two sessions conflict when they share any attendee, DMs
 * included. Pure intersection logic lives in `sessionConflict.ts`; this only
 * loads the data.
 *
 * @param {string} dateIso - The calendar day to check, "YYYY-MM-DD".
 * @param {string[]} attendeeIds - The candidate session's attendee ids.
 * @param {string} [excludeSessionId] - A session id to skip (the one being edited).
 * @returns {Promise<SessionConflict[]>} The blocking sessions, empty when free.
 */
export async function findConflicts(
  dateIso: string,
  attendeeIds: string[],
  excludeSessionId?: string,
): Promise<SessionConflict[]> {
  const attendance = await listActiveSessions(dateIso, dateIso);
  return findConflictingSessions(attendeeIds, attendance, excludeSessionId);
}

/**
 * Turns a conflict into its message: the blocking campaign and the people who
 * would be double-booked.
 *
 * The campaign is always named, whether or not the requester belongs to it. It
 * used to be withheld from non-members (finding B6-03), back when the calendar
 * only showed each user their own campaigns. It now shows every campaign's
 * confirmed sessions to the whole group, name and players included, so hiding
 * the name here would protect nothing and only make the message less useful.
 * The shared player names are members of the requester's own campaign anyway,
 * since the attendee set is a subset of it.
 *
 * @param {SessionConflict} conflict - The blocking session.
 * @returns {{ error: string; params: Record<string, string> }} The i18n key
 *   and its interpolations.
 */
function describeConflict(conflict: SessionConflict): {
  error: string;
  params: Record<string, string>;
} {
  return {
    error: "sessions.errors.playerConflict",
    params: {
      campaign: conflict.campaignName,
      players: conflict.sharedNames.join(", "),
    },
  };
}

/** A campaign member as the viability rule sees them on the day being checked. */
type CampaignRuleMember = {
  userId: string;
  isDm: boolean;
  /** Optional that day: per the requirements governing it, or always optional (`isOptionalOn`). */
  optional: boolean;
};

/**
 * Recomputes a campaign's viability for one day server-side, never trusting a
 * client-claimed value. Same rule as the calendar (`getCalendarViability`):
 * each member's stored answer, overridden by "busy" when they already attend
 * another campaign's active session that day (`findBusySession`), resolved by
 * `computeCampaignViability` (src/lib/viability.ts) under the requirements
 * governing that day. Also returns who can play — answered Sí or Sí (Online)
 * and not busy — which is who a viable session signs up.
 *
 * @param {string} campaignId - The campaign being checked.
 * @param {readonly CampaignRuleMember[]} members - Every member, with whether
 *   the requirements governing that day make them optional.
 * @param {number | null} minPlayers - The minimum number of players governing
 *   that day, or `null` for none.
 * @param {string} dateIso - The calendar day to check, "YYYY-MM-DD".
 * @param {readonly SessionAttendance[]} attendance - Every active session that
 *   day across all campaigns, from `listActiveSessions`.
 * @returns {Promise<{ viability: Viability; availableMemberIds: string[] }>}
 *   The tier (`S`, `O`, `N`, `T` or `B`) and the members who can play.
 */
async function computeCampaignViabilityOnDate(
  campaignId: string,
  members: readonly CampaignRuleMember[],
  minPlayers: number | null,
  dateIso: string,
  attendance: readonly SessionAttendance[],
): Promise<{ viability: Viability; availableMemberIds: string[] }> {
  if (members.length === 0) {
    return { viability: "S", availableMemberIds: [] };
  }

  const rows = await prisma.availability.findMany({
    where: { userId: { in: members.map((member) => member.userId) }, date: toUtcDate(dateIso) },
    select: { userId: true, status: true },
  });

  const statusByUser = new Map(rows.map((row) => [row.userId, row.status]));
  const busyIndex = buildBusyIndex(attendance);
  const resolved = members.map((member) => ({
    ...member,
    availability: resolveMemberAvailability(
      statusByUser.get(member.userId),
      findBusySession(busyIndex, member.userId, campaignId) !== null,
    ),
  }));

  return {
    viability: computeCampaignViability(resolved, minPlayers),
    // Busy already overrides the answer, so a Sí here is someone free to play.
    availableMemberIds: resolved
      .filter((member) => member.availability === "YES" || member.availability === "ONLINE")
      .map((member) => member.userId),
  };
}

/**
 * Lists the user's upcoming active confirmed sessions (today or later) across
 * their own campaigns, ordered by date then start time (MySQL sorts `NULL`
 * first in `ASC`, so all-day sessions lead their day) — feeds "Próximas
 * partidas". Includes each session's attendee list (with each attendee's
 * current answer), the full campaign roster (for the greyed-out "not
 * attending" section), whether the requesting user is a DM of that campaign,
 * and the self-join affordance (roadmap #22) — one extra batched availability
 * query beyond #21, still no per-session query.
 *
 * @param {string} userId - The requesting user.
 * @returns {Promise<UpcomingSessionDto[]>} Future active sessions, soonest first.
 */
export async function listUpcomingSessions(
  userId: string,
): Promise<UpcomingSessionDto[]> {
  const sessions = await prisma.confirmedSession.findMany({
    where: {
      ...ACTIVE_SESSION,
      date: { gte: toUtcDate(todayIso()) },
      campaign: { players: { some: { userId } } },
    },
    select: {
      id: true,
      campaignId: true,
      date: true,
      startTime: true,
      durationMinutes: true,
      mode: true,
      location: true,
      campaign: {
        select: {
          name: true,
          tag: true,
          colorSlot: true,
          system: { select: { name: true } },
          players: {
            select: { userId: true, role: true, user: { select: { name: true, initials: true } } },
          },
        },
      },
      attendees: { select: { userId: true } },
    },
    orderBy: [{ date: "asc" }, { startTime: "asc" }],
  });

  if (sessions.length === 0) {
    return [];
  }

  // Every distinct member across the returned sessions' campaigns, and every
  // distinct date among them — the availability rows needed to know each
  // member's answer for each session's day. One `in` query, not per-session.
  const memberIds = new Set<string>();
  const dateIsos = new Set<string>();
  for (const session of sessions) {
    for (const player of session.campaign.players) {
      memberIds.add(player.userId);
    }
    dateIsos.add(toIsoDate(session.date));
  }

  const availabilityRows = await prisma.availability.findMany({
    where: {
      userId: { in: [...memberIds] },
      date: { in: [...dateIsos].map(toUtcDate) },
    },
    select: { userId: true, date: true, status: true },
  });
  const characters = await prisma.character.findMany({
    where: { campaignId: { in: sessions.map((session) => session.campaignId) }, status: "ACTIVE" },
    select: { campaignId: true, userId: true, name: true },
  });
  const characterByPair = new Map(characters.map((c) => [`${c.campaignId}|${c.userId}`, c.name]));

  const statusByDateUser = new Map<string, PlayerStatusValue>();
  for (const row of availabilityRows) {
    statusByDateUser.set(`${toIsoDate(row.date)}|${row.userId}`, row.status);
  }

  // For each date, the campaign the viewer already attends, if any — the
  // shared-attendee conflict rule guarantees at most one, so a plain map
  // suffices to block self-join on every OTHER campaign's session that day.
  const viewerAttendsByDate = new Map<string, string>();
  for (const session of sessions) {
    if (session.attendees.some((attendee) => attendee.userId === userId)) {
      viewerAttendsByDate.set(toIsoDate(session.date), session.campaign.name);
    }
  }

  const today = todayIso();

  return sessions.map((session) => {
    const dateIso = toIsoDate(session.date);
    const roleByUser = new Map(
      session.campaign.players.map((player) => [player.userId, player.role]),
    );
    const nameByUser = new Map(
      session.campaign.players.map((player) => [player.userId, player.user.name]),
    );
    const initialsByUser = new Map(
      session.campaign.players.map((player) => [player.userId, player.user.initials]),
    );
    const attendeeIdSet = new Set(session.attendees.map((attendee) => attendee.userId));

    const toMember = (memberId: string): SessionMemberDto => ({
      userId: memberId,
      name: nameByUser.get(memberId) ?? "",
      initials: initialsByUser.get(memberId) ?? null,
      isDm: roleByUser.get(memberId) === CampaignRole.DM,
      status: statusByDateUser.get(`${dateIso}|${memberId}`) ?? null,
      character: characterByPair.get(`${session.campaignId}|${memberId}`) ?? null,
    });

    const attendees = [...attendeeIdSet]
      .map(toMember)
      .sort((a, b) => a.name.localeCompare(b.name));
    const campaignMembers = session.campaign.players
      .map((player) => toMember(player.userId))
      .sort((a, b) => a.name.localeCompare(b.name));

    const viewerCanSelfJoinRaw = canSelfJoin({
      isMember: roleByUser.has(userId),
      isAttendee: attendeeIdSet.has(userId),
      status: statusByDateUser.get(`${dateIso}|${userId}`) ?? null,
      sessionActive: true,
      isPast: dateIso < today,
    });
    const blockingCampaign = viewerCanSelfJoinRaw
      ? viewerAttendsByDate.get(dateIso)
      : undefined;

    return {
      id: session.id,
      campaignId: session.campaignId,
      campaignName: session.campaign.name,
      campaignTag: session.campaign.tag,
      campaignColorSlot: session.campaign.colorSlot,
      systemName: session.campaign.system?.name ?? null,
      date: dateIso,
      startTime: session.startTime,
      durationMinutes: session.durationMinutes,
      mode: session.mode,
      location: session.location,
      attendees,
      campaignMembers,
      viewerIsDm: roleByUser.get(userId) === CampaignRole.DM,
      viewerCanSelfJoin: viewerCanSelfJoinRaw && !blockingCampaign,
      viewerSelfJoinBlockedBy: blockingCampaign ?? null,
    };
  });
}

/**
 * Confirms a campaign as playing on a given day. Guards run in order —
 * campaign exists, the user is a DM of it (both collapse a non-member into
 * "not found", mirroring `api/campaigns/[id]/players/route.ts`'s
 * `authorizeDm`, so a stranger cannot probe campaign existence), the date is
 * eligible, and no other active session that day shares an attendee. Without
 * `attendeeIds`, the campaign's viability must be viable (`S`, or `O` when
 * someone plays online — a member already attending another campaign's session
 * that day makes it `B`, never viable) under the requirements governing that
 * day (roadmap #25), and everyone who can play — answered Sí or Sí (Online),
 * not busy — becomes the attendee set. Under the default rule that is the
 * whole membership (roadmap #21 — a viable day means everyone plays); with
 * optional players or a minimum, the ones who cannot make it stay out and can
 * self-join later if they change their answer. With `attendeeIds` (a DM
 * override, roadmap #22), every id must be a campaign member and the confirming
 * DM must be among them; the viability requirement is lifted, and the session
 * is flagged `forced` whenever it wasn't actually viable. Session + attendee rows are created inside
 * a transaction so one is never created without the other.
 *
 * @param {object} input
 * @param {string} input.campaignId - The campaign being confirmed.
 * @param {string} input.dateIso - The day being confirmed, "YYYY-MM-DD".
 * @param {string | null} input.startTime - Optional "HH:MM" start time.
 * @param {number | null} input.durationMinutes - Optional duration, minutes.
 * @param {SessionPlaceInput} input.place - How and where it is played (both optional).
 * @param {string} input.userId - The confirming user (must be a DM of the campaign).
 * @param {string[]} [input.attendeeIds] - Explicit attendee set for a DM
 *   override on a non-viable day; omitted for the #21 frictionless path.
 * @returns {Promise<ConfirmedSessionMutationResult>} The new session, or an
 *   error key (optionally with interpolation `params`).
 */
export async function confirmSession({
  campaignId,
  dateIso,
  startTime,
  durationMinutes,
  place,
  userId,
  attendeeIds,
}: {
  campaignId: string;
  dateIso: string;
  startTime: string | null;
  durationMinutes: number | null;
  place: SessionPlaceInput;
  userId: string;
  attendeeIds?: string[];
}): Promise<ConfirmedSessionMutationResult> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: {
      name: true,
      tag: true,
      colorSlot: true,
      minPlayers: true,
      requirementsSetAt: true,
      archivedAt: true,
      players: {
        select: { userId: true, role: true, optional: true, alwaysOptional: true },
      },
    },
  });
  if (!campaign) {
    return { ok: false, error: "sessions.errors.notFound" };
  }

  const viewer = campaign.players.find((player) => player.userId === userId);
  if (!viewer) {
    return { ok: false, error: "sessions.errors.notFound" };
  }
  if (viewer.role !== CampaignRole.DM) {
    return { ok: false, error: "sessions.errors.forbidden" };
  }
  if (campaign.archivedAt) {
    return { ok: false, error: "sessions.errors.campaignArchived" };
  }

  const holidays = new Set((await listHolidays()).map((holiday) => holiday.date));
  if (!isEligible(dateIso, holidays)) {
    return { ok: false, error: "sessions.errors.notEligible" };
  }

  const memberIds = campaign.players.map((player) => player.userId);
  // The campaign's custom requirements govern this day only up to the session
  // they were set for; past it, the default rule applies.
  const requirementWindows = await loadRequirementWindows([
    { id: campaignId, requirementsSetAt: campaign.requirementsSetAt },
  ]);
  const requirementsApply = requirementsApplyOn(
    requirementWindows.get(campaignId) ?? DEFAULT_REQUIREMENTS_WINDOW,
    dateIso,
  );
  // Every active session that day, across all campaigns — loaded once and
  // shared by the viability check (busy members make it `B`) and the conflict
  // check below.
  const attendance = await listActiveSessions(dateIso, dateIso);
  const { viability, availableMemberIds } = await computeCampaignViabilityOnDate(
    campaignId,
    campaign.players.map((player) => ({
      userId: player.userId,
      isDm: player.role === CampaignRole.DM,
      optional: isOptionalOn(player, requirementsApply),
    })),
    requirementsApply ? campaign.minPlayers : null,
    dateIso,
    attendance,
  );

  let attendees: string[];
  if (attendeeIds === undefined) {
    if (!isViable(viability)) {
      return { ok: false, error: "sessions.errors.attendeesRequired" };
    }
    attendees = availableMemberIds;
  } else {
    const memberIdSet = new Set(memberIds);
    const deduped = [...new Set(attendeeIds)];
    if (deduped.some((id) => !memberIdSet.has(id))) {
      return { ok: false, error: "sessions.errors.notMember" };
    }
    if (!deduped.includes(userId)) {
      return { ok: false, error: "sessions.errors.dmMustAttend" };
    }
    attendees = deduped;
  }

  const conflicts = findConflictingSessions(attendees, attendance);
  if (conflicts.length > 0) {
    const [conflict] = conflicts;
    return {
      ok: false,
      ...describeConflict(conflict),
    };
  }

  // Tracks whether this confirmation happened on a non-viable day (a DM
  // override), regardless of the attendee set chosen — internal data only,
  // never rendered.
  const forced = !isViable(viability);

  try {
    const date = toUtcDate(dateIso);
    const created = await prisma.$transaction(async (tx) => {
      const session = await tx.confirmedSession.create({
        data: {
          campaignId,
          date,
          activeDate: date,
          startTime,
          durationMinutes,
          mode: place.mode,
          location: place.location,
          confirmedById: userId,
          forced,
        },
        select: { id: true },
      });

      await tx.confirmedSessionAttendee.createMany({
        data: attendees.map((attendeeId) => ({
          sessionId: session.id,
          userId: attendeeId,
        })),
      });

      return session;
    });

    return {
      ok: true,
      session: {
        id: created.id,
        campaignId,
        campaignName: campaign.name,
        campaignTag: campaign.tag,
        campaignColorSlot: campaign.colorSlot,
        date: dateIso,
        startTime,
        durationMinutes,
        mode: place.mode,
        location: place.location,
      },
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === UNIQUE_VIOLATION
    ) {
      // Double-submit race: another request confirmed the same (campaign, date)
      // between the checks above and this insert.
      return { ok: false, error: "sessions.errors.alreadyConfirmed" };
    }

    console.error("[SESSIONS/CONFIRM] Failed to confirm session:", error);
    return { ok: false, error: "sessions.errors.unknown" };
  }
}

/**
 * Loads an active session's campaign id and checks the requester is a DM of
 * it. Exported so `PUT /api/sessions/[id]` can authorize **before** parsing
 * the request body — keeping the guard ladder 401 → 404 → 403 → 400, the same
 * order used by `campaigns/[id]/route.ts` — since, unlike `confirmSession`,
 * the session id (and thus its campaign) is already known from the URL. A
 * missing session, an already-cancelled one, or a non-member all collapse
 * into "not found" (an already-cancelled session looks not-found to everyone,
 * including its own DM — cancel is soft-delete, but the REST surface treats
 * the row as gone); a member who is not a DM gets "forbidden".
 *
 * @param {string} id - The session id.
 * @param {string} userId - The requesting user.
 * @returns {Promise<{ campaignId: string; campaignName: string; campaignTag: string; campaignColorSlot: number } | { error: string }>}
 */
export async function authorizeSessionMutation(
  id: string,
  userId: string,
): Promise<
  | { campaignId: string; campaignName: string; campaignTag: string; campaignColorSlot: number }
  | { error: string }
> {
  const session = await prisma.confirmedSession.findFirst({
    where: { id, ...ACTIVE_SESSION },
    select: {
      campaignId: true,
      campaign: { select: { name: true, tag: true, colorSlot: true } },
    },
  });
  if (!session) {
    return { error: "sessions.errors.notFound" };
  }

  const role = await getCampaignRole(userId, session.campaignId);
  if (role === null) {
    return { error: "sessions.errors.notFound" };
  }
  if (role !== CampaignRole.DM) {
    return { error: "sessions.errors.forbidden" };
  }

  return {
    campaignId: session.campaignId,
    campaignName: session.campaign.name,
    campaignTag: session.campaign.tag,
    campaignColorSlot: session.campaign.colorSlot,
  };
}

/**
 * Authorizes removing one attendee (RW-12): a DM of the session's campaign may remove anyone, and any
 * member may remove themselves. A missing or cancelled session and a non-member collapse into "not found";
 * a member removing someone else gets "forbidden".
 *
 * @param {string} sessionId - The session.
 * @param {string} targetUserId - The attendee being removed.
 * @param {string} actingUserId - The requesting user.
 * @returns {Promise<{ campaignId: string; actorIsDm: boolean } | { error: string }>} The campaign and
 *   whether the actor is its DM, or the error key.
 */
async function authorizeAttendeeRemoval(
  sessionId: string,
  targetUserId: string,
  actingUserId: string,
): Promise<{ campaignId: string; actorIsDm: boolean } | { error: string }> {
  const session = await prisma.confirmedSession.findFirst({
    where: { id: sessionId, ...ACTIVE_SESSION },
    select: { campaignId: true },
  });
  if (!session) {
    return { error: "sessions.errors.notFound" };
  }

  const role = await getCampaignRole(actingUserId, session.campaignId);
  if (role === null) {
    return { error: "sessions.errors.notFound" };
  }
  if (role === CampaignRole.DM) {
    return { campaignId: session.campaignId, actorIsDm: true };
  }
  if (actingUserId === targetUserId) {
    return { campaignId: session.campaignId, actorIsDm: false };
  }
  return { error: "sessions.errors.forbidden" };
}

/**
 * Updates an active session's time, mode and place — a full replace, not a partial
 * patch: passing `null` for a field clears it (how a timed session is turned
 * back into an all-day one). Campaign and date are not editable (cancel and
 * confirm again instead). Trusts the caller already authorized via
 * `authorizeSessionMutation` (mirrors `updateCampaign`, which trusts its
 * route's prior `getCampaignRole` check) — the resolved campaign identity is
 * passed in so this does not re-query it.
 *
 * @param {string} id - The session id.
 * @param {{ campaignId: string; campaignName: string; campaignTag: string; campaignColorSlot: number }} authorized - Result of `authorizeSessionMutation`.
 * @param {{ startTime: string | null; durationMinutes: number | null } & SessionPlaceInput} input - The new fields.
 * @returns {Promise<ConfirmedSessionMutationResult>} The updated session, or an error key.
 */
export async function updateSession(
  id: string,
  authorized: { campaignId: string; campaignName: string; campaignTag: string; campaignColorSlot: number },
  input: { startTime: string | null; durationMinutes: number | null } & SessionPlaceInput,
): Promise<ConfirmedSessionMutationResult> {
  try {
    // Conditional on the session still being active, in the write itself. The
    // caller established that with a separate read, and a cancellation landing
    // in between would otherwise be overwritten: the row would take the new
    // time, the caller would be told 200, and the sync queue would be handed an
    // update for a session that no longer exists. Same shape as `cancelSession`
    // — touch only an active row, and read the count to find out whether it
    // was there.
    const changed = await prisma.confirmedSession.updateMany({
      where: { id, ...ACTIVE_SESSION },
      data: {
        startTime: input.startTime,
        durationMinutes: input.durationMinutes,
        mode: input.mode,
        location: input.location,
      },
    });
    if (changed.count === 0) {
      return { ok: false, error: "sessions.errors.notFound" };
    }

    const updated = await prisma.confirmedSession.findUniqueOrThrow({
      where: { id },
      select: { date: true, startTime: true, durationMinutes: true, mode: true, location: true },
    });

    return {
      ok: true,
      session: {
        id,
        campaignId: authorized.campaignId,
        campaignName: authorized.campaignName,
        campaignTag: authorized.campaignTag,
        campaignColorSlot: authorized.campaignColorSlot,
        date: toIsoDate(updated.date),
        startTime: updated.startTime,
        durationMinutes: updated.durationMinutes,
        mode: updated.mode,
        location: updated.location,
      },
    };
  } catch (error) {
    console.error("[SESSIONS/UPDATE] Failed to update session:", error);
    return { ok: false, error: "sessions.errors.unknown" };
  }
}

/**
 * Cancels an active session — a soft delete: stamps `cancelledAt`/
 * `cancelledById` and frees `activeDate` (so the same campaign/day can be
 * confirmed again as a new row) rather than removing it, keeping the row for
 * the Phase 2 statistics view and #23's event cleanup. `DELETE` has no body to
 * validate, so — unlike `updateSession` — this authorizes itself via
 * `authorizeSessionMutation` rather than requiring the route to call it first.
 * Idempotent by construction: the guarded `updateMany` only ever touches an
 * active row, so a race with a concurrent cancel surfaces as "not found",
 * never a double cancellation.
 *
 * @param {string} id - The session id.
 * @param {string} userId - The requesting user (must be a DM of the campaign).
 * @param {string | null} [causeUserId] - Optional member whose plans caused the
 *   cancellation (statistics only); must belong to the campaign.
 * @returns {Promise<CancelSessionResult>} Success with the id, or an error key.
 */
export async function cancelSession(
  id: string,
  userId: string,
  causeUserId: string | null = null,
): Promise<CancelSessionResult> {
  const authorized = await authorizeSessionMutation(id, userId);
  if ("error" in authorized) {
    return { ok: false, error: authorized.error };
  }

  if (causeUserId !== null) {
    const causeRole = await getCampaignRole(causeUserId, authorized.campaignId);
    if (causeRole === null) {
      return { ok: false, error: "sessions.errors.invalidCancelCause" };
    }
  }

  const result = await prisma.confirmedSession.updateMany({
    where: { id, ...ACTIVE_SESSION },
    data: {
      cancelledAt: new Date(),
      cancelledById: userId,
      cancelCauseUserId: causeUserId,
      activeDate: null,
    },
  });

  if (result.count === 0) {
    return { ok: false, error: "sessions.errors.notFound" };
  }

  return { ok: true, id };
}

/**
 * Adds one member as an attendee of an active session (roadmap #22) — serves
 * both a DM-driven addition and a player's own last-minute rejoin ("Apuntarme",
 * la partida"), branching on whether the actor targets themselves. Neither path
 * may touch a session whose date has passed. The DM path may add any campaign
 * member; the self path additionally requires the actor to have answered `YES`
 * or `ONLINE` for the session's date. Both paths then reject an attendee already on the
 * list and a conflicting same-day session the target already attends elsewhere,
 * via `findConflicts` — the same shared-attendee rule `confirmSession` applies.
 *
 * @param {string} sessionId - The active session being joined.
 * @param {string} targetUserId - The user being added.
 * @param {string} actingUserId - The user making the request.
 * @returns {Promise<AttendeeMutationResult>} The added attendee, or an error key.
 */
export async function addAttendee(
  sessionId: string,
  targetUserId: string,
  actingUserId: string,
): Promise<AttendeeMutationResult> {
  const session = await prisma.confirmedSession.findFirst({
    where: { id: sessionId, ...ACTIVE_SESSION },
    select: { campaignId: true, date: true },
  });
  if (!session) {
    return { ok: false, error: "sessions.errors.notFound" };
  }

  const dateIso = toIsoDate(session.date);

  // The session already happened. `canSelfJoin` states this rule, but only the
  // render consults it: the self-join button sends an empty body, so there is
  // no field a schema could reject and nothing downstream re-asserted the date.
  // Anyone posting to this route directly could join — or be added to — a
  // session from any point in the past, putting it in someone's calendar feed
  // for a day that has been and gone. Applies to the DM path too: adding
  // someone to a session that has already happened is not a correction the
  // product offers anywhere.
  if (dateIso < todayIso()) {
    return { ok: false, error: "sessions.errors.past" };
  }

  const isSelf = targetUserId === actingUserId;

  if (isSelf) {
    const role = await getCampaignRole(actingUserId, session.campaignId);
    if (role === null) {
      // Not a member at all — collapses into "not found" like every other
      // session-mutation guard here, hiding existence from strangers.
      return { ok: false, error: "sessions.errors.notFound" };
    }

    const availability = await prisma.availability.findUnique({
      where: { date_userId: { date: session.date, userId: actingUserId } },
      select: { status: true },
    });
    if (!isAvailableResponse(availability?.status)) {
      return { ok: false, error: "sessions.errors.requiresYes" };
    }
  } else {
    const actorRole = await getCampaignRole(actingUserId, session.campaignId);
    if (actorRole === null) {
      return { ok: false, error: "sessions.errors.notFound" };
    }
    if (actorRole !== CampaignRole.DM) {
      return { ok: false, error: "sessions.errors.forbidden" };
    }

    const targetRole = await getCampaignRole(targetUserId, session.campaignId);
    if (targetRole === null) {
      return { ok: false, error: "sessions.errors.notMember" };
    }
  }

  const alreadyAttending = await prisma.confirmedSessionAttendee.findUnique({
    where: { sessionId_userId: { sessionId, userId: targetUserId } },
    select: { userId: true },
  });
  if (alreadyAttending) {
    return { ok: false, error: "sessions.errors.alreadyAttending" };
  }

  const conflicts = await findConflicts(dateIso, [targetUserId], sessionId);
  if (conflicts.length > 0) {
    // Always named, for the same reason as in `describeConflict`: the calendar
    // already shows every campaign's sessions to everyone.
    return {
      ok: false,
      error: "sessions.errors.attendeeConflict",
      params: { campaign: conflicts[0].campaignName },
    };
  }

  try {
    // The "still active" check happened at the top, several queries ago. Under
    // the session's lock, a cancellation racing this one either lands first —
    // and the re-read below refuses — or waits until the attendee exists.
    // Without it the attendee is written onto a cancelled session, and the
    // event queued for them is one nothing will ever delete, because the
    // cancellation's own cleanup already ran.
    const outcome = await prisma.$transaction(async (tx): Promise<"added" | "cancelled"> => {
      await lockRow(tx, "confirmedSession", sessionId);

      const stillActive = await tx.confirmedSession.count({
        where: { id: sessionId, ...ACTIVE_SESSION },
      });
      if (stillActive === 0) {
        return "cancelled";
      }

      await tx.confirmedSessionAttendee.create({
        data: { sessionId, userId: targetUserId, addedById: actingUserId },
      });
      return "added";
    });

    if (outcome === "cancelled") {
      return { ok: false, error: "sessions.errors.notFound" };
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === UNIQUE_VIOLATION
    ) {
      // Double-submit race: someone else added the same attendee first.
      return { ok: false, error: "sessions.errors.alreadyAttending" };
    }

    console.error("[SESSIONS/ADD_ATTENDEE] Failed to add attendee:", error);
    return { ok: false, error: "sessions.errors.unknown" };
  }

  return { ok: true, sessionId, userId: targetUserId };
}

/**
 * Removes one attendee from an active session (roadmap #22). A DM of the campaign
 * may remove anyone; since RW-12 any member may also remove themselves (leaving, or
 * undoing a self-join) — see `authorizeAttendeeRemoval`. Refuses to leave the session with zero attendees or with
 * no DM among the remaining attendees (`sessionRules.ts`'s `canRemoveAttendee`).
 *
 * @param {string} sessionId - The session to remove an attendee from.
 * @param {string} targetUserId - The attendee being removed.
 * @param {string} actingUserId - The requesting user (a DM of the campaign, or the attendee themselves).
 * @returns {Promise<AttendeeMutationResult>} The removed attendee, or an error key.
 */
export async function removeAttendee(
  sessionId: string,
  targetUserId: string,
  actingUserId: string,
): Promise<AttendeeMutationResult> {
  const authorized = await authorizeAttendeeRemoval(sessionId, targetUserId, actingUserId);
  if ("error" in authorized) {
    return { ok: false, error: authorized.error };
  }

  let verdictError: string | null = null;

  try {
    // The refusals below are cross-row invariants — "not the last attendee",
    // "a DM stays among them" — so reading the list and then deleting from it
    // is not enough: two DMs removing two different attendees would each see
    // the other's still present and each conclude the rule held. The session's
    // lock makes the second one count what is actually there.
    const removed = await prisma.$transaction(async (tx): Promise<boolean> => {
      await lockRow(tx, "confirmedSession", sessionId);

      const attendeeRows = await tx.confirmedSessionAttendee.findMany({
        where: { sessionId },
        select: { userId: true },
      });
      const attendeeIds = attendeeRows.map((row) => row.userId);
      if (!attendeeIds.includes(targetUserId)) {
        // Nothing to remove — mirrors cancelSession's "count === 0 → notFound".
        return false;
      }

      const remainingIds = attendeeIds.filter((attendeeId) => attendeeId !== targetUserId);
      const remainingRoles = await tx.campaignPlayer.findMany({
        where: { campaignId: authorized.campaignId, userId: { in: remainingIds } },
        select: { role: true },
      });
      const remainingDms = remainingRoles.filter(
        (row) => row.role === CampaignRole.DM,
      ).length;

      const verdict = canRemoveAttendee({
        actorIsDm: authorized.actorIsDm,
        actorIsSelf: actingUserId === targetUserId,
        remainingAttendees: remainingIds.length,
        remainingDms,
      });
      if (!verdict.allowed) {
        verdictError = `sessions.errors.${verdict.reason}`;
        return false;
      }

      await tx.confirmedSessionAttendee.delete({
        where: { sessionId_userId: { sessionId, userId: targetUserId } },
      });
      return true;
    });

    if (!removed) {
      return { ok: false, error: verdictError ?? "sessions.errors.notFound" };
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      // Race: already removed by a concurrent request.
      return { ok: false, error: "sessions.errors.notFound" };
    }

    console.error("[SESSIONS/REMOVE_ATTENDEE] Failed to remove attendee:", error);
    return { ok: false, error: "sessions.errors.unknown" };
  }

  return { ok: true, sessionId, userId: targetUserId };
}
