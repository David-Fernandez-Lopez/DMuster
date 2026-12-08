import { getInvitationForToken } from "@/lib/invitationService";
import { prisma } from "@/lib/prisma";

jest.mock("@/generated/prisma/client", () => ({ Prisma: {} }));
jest.mock("@/lib/userService", () => ({}));
jest.mock("@/lib/authz", () => ({}));
jest.mock("@/generated/prisma/enums", () => ({ CampaignRole: { DM: "DM", PLAYER: "PLAYER" } }));
jest.mock("@/lib/prisma", () => ({ prisma: { invitation: { findUnique: jest.fn() } } }));

const findUnique = prisma.invitation.findUnique as jest.Mock;
const row = {
  email: "new@example.test",
  role: "PLAYER",
  acceptedAt: null,
  revokedAt: null,
  expiresAt: new Date(Date.now() + 86_400_000),
  invitedBy: { name: "Paola" },
  campaign: {
    id: "c",
    name: "Verkko",
    tag: "VE",
    colorSlot: 1,
    system: { name: "Stormlight" },
    players: [{ role: "DM" }, { role: "PLAYER" }, { role: "PLAYER" }],
  },
};

describe("getInvitationForToken", () => {
  it("names the table and who invites while pending", async () => {
    findUnique.mockResolvedValue(row);
    const result = await getInvitationForToken("token");
    expect(result.ok && result.invitation).toMatchObject({
      inviterName: "Paola",
      campaign: { systemName: "Stormlight", playerCount: 2 },
    });
  });

  it("says nothing about either once the link is dead", async () => {
    findUnique.mockResolvedValue({ ...row, revokedAt: new Date() });
    const result = await getInvitationForToken("token");
    expect(result.ok && result.invitation).toMatchObject({ status: "revoked", campaign: null, inviterName: "" });
  });
});
