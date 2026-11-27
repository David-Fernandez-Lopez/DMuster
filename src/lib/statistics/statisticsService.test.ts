import { prisma } from "@/lib/prisma";

import { getCampaignStats } from "./statisticsService";

jest.mock("@/lib/today", () => ({ todayIso: () => "2026-10-28" }));
jest.mock("@/lib/env", () => ({ env: { APP_TIMEZONE: "Europe/Madrid" } }));
jest.mock("@/lib/holidayService", () => ({ listHolidays: jest.fn().mockResolvedValue([]) }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    campaign: { findMany: jest.fn() },
    confirmedSession: { findMany: jest.fn() },
    availability: { findMany: jest.fn() },
  },
}));

const db = prisma as unknown as {
  campaign: { findMany: jest.Mock };
  confirmedSession: { findMany: jest.Mock };
  availability: { findMany: jest.Mock };
};

const joined = new Date("2026-03-01T10:00:00Z");

/** One campaign with a DM, two players and a cancelled session caused by `sergio`. */
function seed(): void {
  db.campaign.findMany.mockResolvedValue([
    {
      id: "ac",
      tag: "AC",
      name: "Academia",
      colorSlot: 0,
      archivedAt: null,
      players: [
        { userId: "paola", role: "DM", createdAt: joined, user: { name: "Paola" } },
        { userId: "david", role: "PLAYER", createdAt: joined, user: { name: "David" } },
        { userId: "sergio", role: "PLAYER", createdAt: joined, user: { name: "Sergio" } },
      ],
    },
  ]);
  db.confirmedSession.findMany.mockResolvedValue([
    {
      id: "s1",
      campaignId: "ac",
      date: new Date("2026-05-01T00:00:00Z"),
      startTime: "17:00",
      durationMinutes: 240,
      forced: false,
      confirmedById: "paola",
      createdAt: new Date("2026-04-20T10:00:00Z"),
      cancelledAt: null,
      cancelCauseUserId: null,
      attendees: [{ userId: "paola", createdAt: new Date("2026-04-20T10:00:00Z") }],
    },
    {
      id: "s2",
      campaignId: "ac",
      date: new Date("2026-05-08T00:00:00Z"),
      startTime: "17:00",
      durationMinutes: 240,
      forced: false,
      confirmedById: "paola",
      createdAt: new Date("2026-04-25T10:00:00Z"),
      cancelledAt: new Date("2026-05-07T10:00:00Z"),
      cancelCauseUserId: "sergio",
      attendees: [],
    },
  ]);
  db.availability.findMany.mockResolvedValue([]);
}

describe("getCampaignStats cancellation causes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    seed();
  });

  it("gives a DM of the campaign the causes", async () => {
    const view = await getCampaignStats("ac", "paola", "all");
    expect(view?.stats.causes).toEqual([{ userId: "sergio", n: 1 }]);
  });

  it("withholds the causes from a player of the campaign but keeps the counts", async () => {
    const view = await getCampaignStats("ac", "david", "all");
    expect(view).not.toBeNull();
    expect(view?.stats.causes).toBeNull();
    expect(view?.stats.canceled).toBe(1);
    expect(view?.stats.lateCancel).toBe(1);
  });

  it("answers null to someone who is not a member", async () => {
    expect(await getCampaignStats("ac", "stranger", "all")).toBeNull();
  });
});
