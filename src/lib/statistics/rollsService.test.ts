import { prisma } from "@/lib/prisma";

import { rollsOfPlayer } from "./rolls";
import { loadStatRolls } from "./rollsService";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    diceEvent: { findMany: jest.fn() },
    campaign: { findMany: jest.fn() },
  },
}));

const db = prisma as unknown as {
  diceEvent: { findMany: jest.Mock };
  campaign: { findMany: jest.Mock };
};

const skill = { id: "sk", key: "ATHLETICS", category: "SKILL", nameEs: "Atletismo", nameEn: "Athletics" };

/**
 * A dice event row as Prisma returns it.
 *
 * @param {string} id - Row id.
 * @param {Record<string, unknown>} over - Fields to override.
 * @returns {Record<string, unknown>} The row.
 */
function event(id: string, over: Record<string, unknown>) {
  return {
    id,
    campaignId: "academia",
    userId: "david",
    characterId: null,
    kind: "FUMBLE",
    date: new Date("2026-11-15T00:00:00Z"),
    time: "18:40",
    createdById: "paola",
    importKey: null,
    skill,
    ...over,
  };
}

beforeEach(() => {
  db.campaign.findMany.mockResolvedValue([
    {
      id: "academia",
      showDmRolls: false,
      players: [
        { userId: "paola", role: "DM" },
        { userId: "david", role: "PLAYER" },
      ],
    },
  ]);
  db.diceEvent.findMany.mockResolvedValue([
    event("e1", { characterId: "kaladin" }),
    event("e2", { characterId: "teft", date: new Date("2026-12-28T00:00:00Z") }),
    event("e3", { userId: "paola" }),
    event("e4", { importKey: "excel:david:academia:B4", date: new Date("2026-03-02T00:00:00Z") }),
  ]);
});

describe("loadStatRolls", () => {
  it("maps the rows, hides the DM's rolls and keeps the player's across characters", async () => {
    const rolls = await loadStatRolls();

    expect(rolls.map((r) => r.id)).toEqual(["e1", "e2", "e4"]);
    expect(rolls[0]).toEqual({
      id: "e1",
      campaignId: "academia",
      userId: "david",
      characterId: "kaladin",
      kind: "FUMBLE",
      skill,
      date: "2026-11-15",
      time: "18:40",
      createdById: "paola",
      imported: false,
    });
    expect(rollsOfPlayer(rolls, "david").map((r) => r.characterId)).toEqual(["kaladin", "teft", null]);
    expect(rolls.find((r) => r.id === "e4")?.imported).toBe(true);
  });

  it("applies the period and the imported filter", async () => {
    const rolls = await loadStatRolls({ from: "2026-01-01", to: "2026-12-27", excludeImported: true });

    expect(rolls.map((r) => r.id)).toEqual(["e1"]);
  });
});
