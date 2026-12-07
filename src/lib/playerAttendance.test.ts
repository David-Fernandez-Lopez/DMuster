import { attendanceOf } from "@/lib/campaignRequirements";
import { changeMemberRole } from "@/lib/campaignPlayerService";
import { setPlayerAttendance } from "@/lib/campaignRequirementsService";
import { prisma } from "@/lib/prisma";
import { campaignMemberUpdateSchema } from "@/lib/validation/campaign";

// RW-17 · the players tab: the four attendance states and the change of role.

jest.mock("@/lib/today", () => ({ todayIso: () => "2026-10-25" }));
jest.mock("@/lib/rowLock", () => ({ lockRow: jest.fn() }));
jest.mock("@/lib/env", () => ({ env: { APP_TIMEZONE: "Europe/Madrid" } }));
jest.mock("@/generated/prisma/client", () => ({
  Prisma: { PrismaClientKnownRequestError: class extends Error {} },
}));
jest.mock("@/lib/prisma", () => ({ prisma: { $transaction: jest.fn() } }));

const transaction = prisma.$transaction as unknown as jest.Mock;

type Member = { userId: string; role: "DM" | "PLAYER"; optional: boolean; alwaysOptional: boolean };
const player = (userId: string, flags: Partial<Member> = {}): Member => ({
  userId,
  role: "PLAYER",
  optional: false,
  alwaysOptional: false,
  ...flags,
});

let tx: Record<string, Record<string, jest.Mock>>;

/** A campaign with a DM and the given players; `saved` opens a requirements window. */
function campaign(players: Member[], saved: { minPlayers: number | null } | null = null) {
  const members = [player("dm", { role: "DM" }), ...players];
  tx = {
    campaign: {
      findUnique: jest.fn().mockResolvedValue({
        id: "c",
        minPlayers: saved?.minPlayers ?? null,
        requirementsSetAt: saved ? new Date("2026-10-20T10:00:00Z") : null,
        players: members,
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    campaignPlayer: { update: jest.fn(), updateMany: jest.fn() },
    confirmedSession: { findMany: jest.fn().mockResolvedValue([]) },
  };
  transaction.mockImplementation((callback: (client: typeof tx) => unknown) => callback(tx));
}

/** The ids written as optional for the next session. */
const writtenOptional = () => tx.campaignPlayer.updateMany.mock.calls.at(-1)?.[0].where.userId.in;

beforeEach(() => jest.clearAllMocks());

describe("attendanceOf", () => {
  it("names the two flags, ignoring `optional` without a window", () => {
    expect(attendanceOf({ optional: false, alwaysOptional: false }, false)).toBe("REQUIRED");
    expect(attendanceOf({ optional: true, alwaysOptional: false }, false)).toBe("REQUIRED");
    expect(attendanceOf({ optional: true, alwaysOptional: false }, true)).toBe("OPTIONAL_ONCE");
    expect(attendanceOf({ optional: false, alwaysOptional: true }, false)).toBe("ALWAYS_OPTIONAL");
    expect(attendanceOf({ optional: true, alwaysOptional: true }, true)).toBe("ALWAYS_OPTIONAL");
    expect(attendanceOf({ optional: false, alwaysOptional: true }, true)).toBe("REQUIRED_ONCE");
  });
});

describe("setPlayerAttendance", () => {
  it("makes a player optional just this time", async () => {
    campaign([player("ana"), player("bea")]);
    await expect(setPlayerAttendance("c", "ana", "OPTIONAL_ONCE")).resolves.toEqual({ ok: true });
    expect(writtenOptional()).toEqual(["ana"]);
    expect(tx.campaign.update.mock.calls[0][0].data).toMatchObject({ minPlayers: null });
    expect(tx.campaignPlayer.update).not.toHaveBeenCalled();
  });

  it("marks them always optional, which on its own is the default rule", async () => {
    campaign([player("ana"), player("bea")]);
    await expect(setPlayerAttendance("c", "ana", "ALWAYS_OPTIONAL")).resolves.toEqual({ ok: true });
    expect(tx.campaign.update.mock.calls[0][0].data).toEqual({ minPlayers: null, requirementsSetAt: null });
    expect(tx.campaignPlayer.update.mock.calls[0][0].data).toEqual({ alwaysOptional: true });
  });

  it("needs an always-optional player for this session only", async () => {
    campaign([player("ana", { alwaysOptional: true }), player("bea")]);
    await expect(setPlayerAttendance("c", "ana", "REQUIRED_ONCE")).resolves.toEqual({ ok: true });
    expect(writtenOptional()).toEqual([]);
    expect(tx.campaign.update.mock.calls[0][0].data.requirementsSetAt).toBeInstanceOf(Date);
    expect(tx.campaignPlayer.update).not.toHaveBeenCalled();
  });

  it("closes the window when the choice brings back the default, and keeps the minimum otherwise", async () => {
    campaign([player("ana", { optional: true }), player("bea")], { minPlayers: null });
    await setPlayerAttendance("c", "ana", "REQUIRED");
    expect(tx.campaign.update.mock.calls[0][0].data).toEqual({ minPlayers: null, requirementsSetAt: null });

    campaign([player("ana", { optional: true }), player("bea")], { minPlayers: 2 });
    await setPlayerAttendance("c", "ana", "REQUIRED");
    expect(tx.campaign.update.mock.calls[0][0].data).toMatchObject({ minPlayers: 2 });
  });

  it("always leaves one player who is not always optional", async () => {
    campaign([player("ana"), player("bea", { alwaysOptional: true })]);
    await expect(setPlayerAttendance("c", "ana", "ALWAYS_OPTIONAL")).resolves.toEqual({
      ok: false,
      error: "campaigns.players.errors.lastRequired",
    });
  });

  it("refuses to need nobody, writing nothing", async () => {
    campaign([player("ana"), player("bea", { optional: true })], { minPlayers: null });
    await expect(setPlayerAttendance("c", "ana", "OPTIONAL_ONCE")).resolves.toEqual({
      ok: false,
      error: "campaigns.requirements.errors.empty",
    });
    expect(tx.campaign.update).not.toHaveBeenCalled();
    expect(tx.campaignPlayer.update).not.toHaveBeenCalled();
  });

  it("only applies to players of the campaign", async () => {
    campaign([player("ana")]);
    await expect(setPlayerAttendance("c", "dm", "REQUIRED")).resolves.toMatchObject({
      error: "campaigns.players.errors.notPlayer",
    });
    await expect(setPlayerAttendance("c", "nobody", "REQUIRED")).resolves.toMatchObject({
      error: "campaigns.players.errors.notMember",
    });
  });
});

describe("changeMemberRole", () => {
  /** A transaction for a member holding `role`, with `count` answering the DM or player counts. */
  function member(role: "DM" | "PLAYER", count: number) {
    tx = {
      campaignPlayer: {
        findUnique: jest.fn().mockResolvedValue({ role }),
        count: jest.fn().mockResolvedValue(count),
        update: jest.fn(),
      },
      character: { updateMany: jest.fn() },
      campaign: { updateMany: jest.fn() },
    };
    transaction.mockImplementation((callback: (client: typeof tx) => unknown) => callback(tx));
  }

  it("retires the character of a promoted player and lowers a minimum that no longer fits", async () => {
    member("PLAYER", 3);
    await expect(changeMemberRole("c", "ana", "DM")).resolves.toEqual({ ok: true });
    expect(tx.campaignPlayer.update.mock.calls[0][0].data).toEqual({ role: "DM", optional: false, alwaysOptional: false });
    expect(tx.character.updateMany.mock.calls[0][0]).toMatchObject({
      where: { campaignId: "c", userId: "ana", status: "ACTIVE" },
      data: { status: "RETIRED" },
    });
    expect(tx.campaign.updateMany).toHaveBeenCalledWith({ where: { id: "c", minPlayers: { gt: 3 } }, data: { minPlayers: 3 } });
  });

  it("drops the requirements when no player is left", async () => {
    member("PLAYER", 0);
    await changeMemberRole("c", "ana", "DM");
    expect(tx.campaign.updateMany.mock.calls[0][0].data).toEqual({ minPlayers: null, requirementsSetAt: null });
  });

  it("never lets the last DM step down", async () => {
    member("DM", 1);
    await expect(changeMemberRole("c", "paola", "PLAYER")).resolves.toEqual({
      ok: false,
      error: "campaigns.players.errors.lastDm",
    });
    expect(tx.campaignPlayer.update).not.toHaveBeenCalled();
  });

  it("turns a second DM into a player, touching no character", async () => {
    member("DM", 2);
    await expect(changeMemberRole("c", "paola", "PLAYER")).resolves.toEqual({ ok: true });
    expect(tx.character.updateMany).not.toHaveBeenCalled();
  });
});

describe("campaignMemberUpdateSchema", () => {
  it("takes an attendance or a role, not both nor anything else", () => {
    expect(campaignMemberUpdateSchema.safeParse({ userId: "u", attendance: "REQUIRED_ONCE" }).success).toBe(true);
    expect(campaignMemberUpdateSchema.safeParse({ userId: "u", role: "DM" }).success).toBe(true);
    expect(campaignMemberUpdateSchema.safeParse({ userId: "u", role: "DM", attendance: "REQUIRED" }).success).toBe(false);
    expect(campaignMemberUpdateSchema.safeParse({ userId: "u", alwaysOptional: true }).success).toBe(false);
  });
});
