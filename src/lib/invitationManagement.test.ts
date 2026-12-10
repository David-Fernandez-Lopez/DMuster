import { getCampaignRole } from "@/lib/authz";
import {
  canManageInvitation,
  createInvitation,
  listCampaignInvitations,
  regenerateInvitation,
  revokeInvitation,
} from "@/lib/invitationService";
import { prisma } from "@/lib/prisma";

jest.mock("@/generated/prisma/client", () => ({ Prisma: {} }));
jest.mock("@/lib/userService", () => ({}));
jest.mock("@/lib/authz", () => ({ getCampaignRole: jest.fn() }));
jest.mock("@/generated/prisma/enums", () => ({ CampaignRole: { DM: "DM", PLAYER: "PLAYER" } }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    invitation: { findUnique: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn(), create: jest.fn() },
    user: { findUnique: jest.fn() },
    campaign: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const role = getCampaignRole as jest.Mock;
const db = prisma as unknown as {
  invitation: Record<"findUnique" | "findMany" | "findFirst" | "updateMany" | "create", jest.Mock>;
  user: { findUnique: jest.Mock };
  campaign: { findUnique: jest.Mock };
  $transaction: jest.Mock;
};

const FUTURE = new Date(Date.now() + 86_400_000);
const row = (extra: object = {}) => ({
  id: "new",
  email: "irene@example.test",
  role: "PLAYER",
  expiresAt: FUTURE,
  acceptedAt: null,
  revokedAt: null,
  createdAt: new Date(),
  invitedBy: { name: "Paola" },
  acceptedBy: null,
  campaign: { id: "c1", name: "Academia", tag: "AC", colorSlot: 0 },
  ...extra,
});

describe("who manages an invitation (RW-33)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  it("is its sender or a DM of its campaign, nobody else", async () => {
    role.mockResolvedValue("DM");
    expect(await canManageInvitation("sender", { invitedById: "sender", campaignId: "c1" })).toBe(true);
    expect(await canManageInvitation("other-dm", { invitedById: "sender", campaignId: "c1" })).toBe(true);
    expect(role).toHaveBeenCalledWith("other-dm", "c1");
    role.mockResolvedValue("PLAYER");
    expect(await canManageInvitation("player", { invitedById: "sender", campaignId: "c1" })).toBe(false);
    role.mockResolvedValue(null);
    expect(await canManageInvitation("outsider", { invitedById: "sender", campaignId: "c1" })).toBe(false);
  });

  it("an invitation without a campaign stays with its sender", async () => {
    expect(await canManageInvitation("sender", { invitedById: "sender", campaignId: null })).toBe(true);
    expect(await canManageInvitation("another-dm", { invitedById: "sender", campaignId: null })).toBe(false);
    expect(role).not.toHaveBeenCalled();
  });

  it("revoke lets a DM of the campaign cancel a colleague's invitation, and refuses a stranger", async () => {
    db.invitation.findUnique.mockResolvedValue({ invitedById: "sender", campaignId: "c1" });
    db.invitation.updateMany.mockResolvedValue({ count: 1 });
    role.mockResolvedValue("DM");
    await expect(revokeInvitation("i1", "other-dm")).resolves.toEqual({ ok: true, id: "i1" });
    role.mockResolvedValue(null);
    await expect(revokeInvitation("i1", "stranger")).resolves.toEqual({ ok: false, error: "invitations.errors.forbidden" });
  });
});

describe("regenerateInvitation (RW-33)", () => {
  let tx: { user: { findUnique: jest.Mock }; invitation: { updateMany: jest.Mock; create: jest.Mock } };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
    tx = { user: { findUnique: jest.fn().mockResolvedValue(null) }, invitation: { updateMany: jest.fn(), create: jest.fn() } };
    db.$transaction.mockImplementation((callback: (client: typeof tx) => unknown) => callback(tx));
    db.invitation.findUnique.mockResolvedValue({ invitedById: "sender", campaignId: "c1", email: "irene@example.test", role: "PLAYER" });
    db.campaign.findUnique.mockResolvedValue({ archivedAt: null });
    role.mockResolvedValue("DM");
  });

  it("revokes the old one and creates a fresh one for the same email, campaign and role, sent by the actor", async () => {
    tx.invitation.updateMany.mockResolvedValue({ count: 1 });
    tx.invitation.create.mockResolvedValue(row());
    const result = await regenerateInvitation("old", "other-dm");
    expect(result.ok && result.token).toEqual(expect.any(String));
    expect(tx.invitation.updateMany).toHaveBeenCalledWith({ where: { id: "old", acceptedAt: null }, data: { revokedAt: expect.any(Date) } });
    const data = tx.invitation.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ email: "irene@example.test", campaignId: "c1", role: "PLAYER", invitedById: "other-dm" });
    // Only the hash is stored, never the token itself.
    expect(Object.values(data)).not.toContain(result.ok && result.token);
    expect(result.ok && JSON.stringify(result.invitation)).not.toContain("tokenHash");
  });

  it("refuses an accepted invitation, a stranger, an archived campaign and an email that registered meanwhile", async () => {
    tx.invitation.updateMany.mockResolvedValue({ count: 0 });
    await expect(regenerateInvitation("old", "other-dm")).resolves.toEqual({ ok: false, error: "invitations.errors.alreadyAccepted" });
    expect(tx.invitation.create).not.toHaveBeenCalled();

    role.mockResolvedValue("PLAYER");
    await expect(regenerateInvitation("old", "stranger")).resolves.toEqual({ ok: false, error: "invitations.errors.forbidden" });

    role.mockResolvedValue("DM");
    db.campaign.findUnique.mockResolvedValue({ archivedAt: new Date() });
    await expect(regenerateInvitation("old", "other-dm")).resolves.toEqual({ ok: false, error: "invitations.errors.archived" });

    db.campaign.findUnique.mockResolvedValue({ archivedAt: null });
    tx.user.findUnique.mockResolvedValue({ id: "u" });
    await expect(regenerateInvitation("old", "other-dm")).resolves.toEqual({ ok: false, error: "invitations.errors.emailTaken" });
  });

  it("reports a missing invitation", async () => {
    db.invitation.findUnique.mockResolvedValue(null);
    await expect(regenerateInvitation("nope", "x")).resolves.toEqual({ ok: false, error: "invitations.errors.notFound" });
  });
});

describe("listCampaignInvitations and createInvitation (RW-33)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.user.findUnique.mockResolvedValue(null);
    db.invitation.findFirst.mockResolvedValue(null);
  });

  it("only a DM of the campaign reads them; the DTO names who joined and carries no hash", async () => {
    role.mockResolvedValue("PLAYER");
    await expect(listCampaignInvitations("c1", "ana")).resolves.toEqual({ ok: false, error: "invitations.errors.forbidden" });
    expect(db.invitation.findMany).not.toHaveBeenCalled();

    role.mockResolvedValue("DM");
    db.invitation.findMany.mockResolvedValue([row({ acceptedAt: new Date(), acceptedBy: { name: "Irene" } })]);
    const result = await listCampaignInvitations("c1", "paola");
    expect(result.ok && result.invitations[0]).toMatchObject({ status: "accepted", acceptedByName: "Irene", invitedByName: "Paola" });
    expect(JSON.stringify(result)).not.toContain("tokenHash");
  });

  it("creating for an archived campaign is refused", async () => {
    role.mockResolvedValue("DM");
    db.campaign.findUnique.mockResolvedValue({ archivedAt: new Date() });
    await expect(createInvitation({ email: "x@example.test", campaignId: "c1", role: "PLAYER" as never, invitedById: "paola" })).resolves.toEqual({
      ok: false,
      error: "invitations.errors.archived",
    });
    expect(db.invitation.create).not.toHaveBeenCalled();
  });
});
