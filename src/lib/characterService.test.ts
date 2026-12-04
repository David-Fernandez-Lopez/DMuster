import {
  assignPreviousEntries,
  countUnassignedEntries,
  countUnassignedEntriesByPlayer,
  createCharacter,
  getActiveCharacterId,
  listCharacters,
  updateCharacter,
} from "@/lib/characterService";
import { getCampaignRole } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { lockRow } from "@/lib/rowLock";

// The generated client is ESM (`import.meta.url`), which ts-jest cannot parse.
jest.mock("@/generated/prisma/enums", () => ({ CampaignRole: { DM: "DM", PLAYER: "PLAYER" } }));
jest.mock("@/lib/rowLock", () => ({ lockRow: jest.fn() }));
jest.mock("@/lib/authz", () => ({ getCampaignRole: jest.fn() }));
jest.mock("@/lib/env", () => ({ env: { APP_TIMEZONE: "Europe/Madrid" } }));
jest.mock("@/lib/today", () => ({ todayIso: () => "2026-12-03" }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: jest.fn(),
    character: { findFirst: jest.fn(), findMany: jest.fn() },
    diceEvent: { groupBy: jest.fn() },
  },
}));

type CharacterRecord = {
  id: string;
  campaignId: string;
  userId: string;
  name: string;
  concept: string | null;
  status: "ACTIVE" | "RETIRED" | "FALLEN";
  epitaph: string | null;
  startedAt?: Date;
  endedAt: Date | null;
  createdById: string;
};
type EntryRecord = { id: string; campaignId: string; userId: string; characterId: string | null };

const db = prisma as unknown as {
  $transaction: jest.Mock;
  character: { findFirst: jest.Mock; findMany: jest.Mock };
  diceEvent: { groupBy: jest.Mock };
};
const roleOf = getCampaignRole as jest.Mock;

/** Campaign "academia": Paola is DM, Ana and David play. */
const ROLES: Record<string, "DM" | "PLAYER"> = { paola: "DM", ana: "PLAYER", david: "PLAYER" };

let characters: CharacterRecord[];
let entries: EntryRecord[];

/**
 * Tiny in-memory stand-in for the transaction client: enough of
 * `character` and `diceEvent` to check the service's behaviour, not its queries.
 */
function fakeTx() {
  const matches = (row: Record<string, unknown>, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  return {
    character: {
      findFirst: jest.fn(async ({ where }) => characters.find((c) => matches(c, where)) ?? null),
      create: jest.fn(async ({ data }) => {
        const row: CharacterRecord = {
          id: `c${characters.length + 1}`,
          status: "ACTIVE",
          epitaph: null,
          endedAt: null,
          concept: null,
          ...data,
        };
        characters.push(row);
        return { id: row.id };
      }),
      update: jest.fn(async ({ where, data }) => {
        const row = characters.find((c) => c.id === where.id)!;
        Object.assign(row, data);
        return { id: row.id };
      }),
    },
    diceEvent: {
      updateMany: jest.fn(async ({ where, data }) => {
        const hit = entries.filter((e) => matches(e, where));
        hit.forEach((e) => Object.assign(e, data));
        return { count: hit.length };
      }),
    },
  };
}

let tx: ReturnType<typeof fakeTx>;

beforeEach(() => {
  jest.clearAllMocks();
  characters = [];
  entries = [];
  tx = fakeTx();
  db.$transaction.mockImplementation((callback: (client: typeof tx) => unknown) => callback(tx));
  roleOf.mockImplementation(async (userId: string) => ROLES[userId] ?? null);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

const active = (userId: string) => characters.filter((c) => c.userId === userId && c.status === "ACTIVE");

describe("createCharacter · the month it started in", () => {
  it("starts now when no month is given", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    expect(characters[0].startedAt).toBeUndefined(); // the column's default (now) applies
  });

  it("stores the chosen month as noon UTC of its first day", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan", startedMonth: "2019-03" });

    expect(characters[0].startedAt?.toISOString()).toBe("2019-03-01T12:00:00.000Z");
  });

  it("accepts the current month and refuses a future one", async () => {
    await expect(
      createCharacter("academia", "ana", { userId: "ana", name: "Shallan", startedMonth: "2026-12" }),
    ).resolves.toMatchObject({ ok: true });

    await expect(
      createCharacter("academia", "david", { userId: "david", name: "Kaladin", startedMonth: "2027-01" }),
    ).resolves.toEqual({ ok: false, error: "characters.errors.startedFuture" });
    expect(characters).toHaveLength(1);
  });

  it("does not close the active character when the month is refused", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    await createCharacter("academia", "ana", {
      userId: "ana",
      name: "Velo",
      startedMonth: "2027-01",
      close: { status: "RETIRED" },
    });

    expect(active("ana")).toHaveLength(1);
    expect(characters[0].status).toBe("ACTIVE");
  });
});

describe("updateCharacter · the month it started in", () => {
  it("moves the start to the chosen month and keeps it when none is sent", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    await updateCharacter("academia", "c1", "ana", { name: "Shallan", startedMonth: "2018-07" });
    expect(characters[0].startedAt?.toISOString()).toBe("2018-07-01T12:00:00.000Z");

    await updateCharacter("academia", "c1", "ana", { name: "Shallan Davar" });
    expect(characters[0].startedAt?.toISOString()).toBe("2018-07-01T12:00:00.000Z");
  });

  it("refuses a future month", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    await expect(updateCharacter("academia", "c1", "ana", { name: "Shallan", startedMonth: "2027-01" })).resolves.toEqual({
      ok: false,
      error: "characters.errors.startedFuture",
    });
  });

  it("refuses a closed character a start after the month it ended in", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan", startedMonth: "2019-03" });
    characters[0].status = "FALLEN";
    characters[0].endedAt = new Date("2021-05-10T10:00:00Z");

    await expect(updateCharacter("academia", "c1", "ana", { name: "Shallan", startedMonth: "2021-06" })).resolves.toEqual({
      ok: false,
      error: "characters.errors.startedAfterEnd",
    });
    await expect(updateCharacter("academia", "c1", "ana", { name: "Shallan", startedMonth: "2021-05" })).resolves.toMatchObject({ ok: true });
  });
});

describe("createCharacter", () => {
  it("creates the player's character under the campaign lock, with the actor as author", async () => {
    const result = await createCharacter("academia", "ana", { userId: "ana", name: "Shallan", concept: "Erudita" });

    expect(result).toEqual({ ok: true, characterId: "c1" });
    expect(lockRow).toHaveBeenCalledWith(tx, "campaign", "academia");
    expect(characters[0]).toMatchObject({ userId: "ana", name: "Shallan", concept: "Erudita", status: "ACTIVE", createdById: "ana" });
  });

  it("allows only one active character per player and campaign", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    await expect(createCharacter("academia", "ana", { userId: "ana", name: "Velo" })).resolves.toEqual({
      ok: false,
      error: "characters.errors.activeExists",
    });
    expect(active("ana")).toHaveLength(1);
  });

  it("refuses a character for a DM, even when a DM asks", async () => {
    await expect(createCharacter("academia", "paola", { userId: "paola", name: "PNJ" })).resolves.toEqual({
      ok: false,
      error: "characters.errors.dmNoCharacter",
    });
    expect(characters).toHaveLength(0);
  });

  it("refuses a player who is not in the campaign", async () => {
    await expect(createCharacter("academia", "paola", { userId: "sergio", name: "X" })).resolves.toEqual({
      ok: false,
      error: "characters.errors.playerNotMember",
    });
  });

  it("lets a DM create it for a player, but not another player", async () => {
    await expect(createCharacter("academia", "paola", { userId: "ana", name: "Shallan" })).resolves.toMatchObject({ ok: true });
    await expect(createCharacter("academia", "david", { userId: "ana", name: "Velo", close: { status: "RETIRED" } }))
      .resolves.toEqual({ ok: false, error: "characters.errors.forbidden" });
  });
});

describe("createCharacter with assignPrevious", () => {
  it("gives the new character the player's entries without one, in the same transaction", async () => {
    entries = [
      { id: "e1", campaignId: "academia", userId: "ana", characterId: null },
      { id: "e2", campaignId: "academia", userId: "david", characterId: null },
      { id: "e3", campaignId: "orden", userId: "ana", characterId: null },
    ];

    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan", assignPrevious: true });

    expect(entries.map((e) => e.characterId)).toEqual(["c1", null, null]);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });

  it("leaves them under the player when not asked", async () => {
    entries = [{ id: "e1", campaignId: "academia", userId: "ana", characterId: null }];

    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan", assignPrevious: false });

    expect(entries[0].characterId).toBeNull();
  });
});

describe("changing character (create with close)", () => {
  it("closes the active one with its ending and epitaph, keeps it as history and creates the new one", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    const result = await createCharacter("academia", "ana", {
      userId: "ana",
      name: "Velo",
      close: { status: "FALLEN", epitaph: "Dibujó hasta el final" },
    });

    expect(result).toEqual({ ok: true, characterId: "c2" });
    expect(characters).toHaveLength(2);
    expect(characters[0]).toMatchObject({ name: "Shallan", status: "FALLEN", epitaph: "Dibujó hasta el final" });
    expect(characters[0].endedAt).toBeInstanceOf(Date);
    expect(active("ana").map((c) => c.name)).toEqual(["Velo"]);
  });

  it("fails when there is no active character to close", async () => {
    await expect(
      createCharacter("academia", "ana", { userId: "ana", name: "Velo", close: { status: "RETIRED" } }),
    ).resolves.toEqual({ ok: false, error: "characters.errors.noActiveCharacter" });
    expect(characters).toHaveLength(0);
  });
});

describe("updateCharacter", () => {
  beforeEach(async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });
  });

  it("renames it and sets its concept", async () => {
    await expect(updateCharacter("academia", "c1", "ana", { name: "Shallan Davar", concept: "Tejedora" }))
      .resolves.toEqual({ ok: true, characterId: "c1" });
    expect(characters[0]).toMatchObject({ name: "Shallan Davar", concept: "Tejedora", status: "ACTIVE" });
  });

  it("refuses an epitaph on an active character", async () => {
    await expect(updateCharacter("academia", "c1", "ana", { name: "Shallan", epitaph: "Aún no" })).resolves.toEqual({
      ok: false,
      error: "characters.errors.epitaphOnActive",
    });
  });

  it("edits the epitaph once it is closed", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Velo", close: { status: "RETIRED" } });

    await updateCharacter("academia", "c1", "paola", { name: "Shallan", epitaph: "Volvió a casa" });

    expect(characters[0]).toMatchObject({ status: "RETIRED", epitaph: "Volvió a casa" });
  });

  it("is not found from another campaign, and forbidden to another player", async () => {
    await expect(updateCharacter("orden", "c1", "ana", { name: "X" })).resolves.toEqual({
      ok: false,
      error: "characters.errors.notFound",
    });
    await expect(updateCharacter("academia", "c1", "david", { name: "X" })).resolves.toEqual({
      ok: false,
      error: "characters.errors.forbidden",
    });
  });
});

describe("assignPreviousEntries", () => {
  it("moves only that player's entries in that campaign that have no character", async () => {
    entries = [
      { id: "e1", campaignId: "academia", userId: "ana", characterId: null }, // logged before
      { id: "e2", campaignId: "academia", userId: "ana", characterId: null }, // imported
      { id: "e3", campaignId: "academia", userId: "ana", characterId: "old" }, // another character's
      { id: "e4", campaignId: "academia", userId: "david", characterId: null }, // another player's
      { id: "e5", campaignId: "orden", userId: "ana", characterId: null }, // another campaign's
    ];
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    await expect(assignPreviousEntries("academia", "c1", "ana")).resolves.toEqual({ ok: true, count: 2 });

    expect(entries.map((e) => e.characterId)).toEqual(["c1", "c1", "old", null, null]);
  });

  it("leaves imported entries alone until someone assigns them", async () => {
    entries = [{ id: "e1", campaignId: "academia", userId: "ana", characterId: null }];

    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    expect(entries[0].characterId).toBeNull();
  });

  it("is forbidden to another player", async () => {
    await createCharacter("academia", "ana", { userId: "ana", name: "Shallan" });

    await expect(assignPreviousEntries("academia", "c1", "david")).resolves.toEqual({
      ok: false,
      error: "characters.errors.forbidden",
    });
  });
});

describe("reads", () => {
  it("getActiveCharacterId returns the active character or null", async () => {
    const client = { character: { findFirst: jest.fn().mockResolvedValueOnce({ id: "c1" }).mockResolvedValueOnce(null) } };

    await expect(getActiveCharacterId(client as never, "academia", "ana")).resolves.toBe("c1");
    await expect(getActiveCharacterId(client as never, "academia", "ana")).resolves.toBeNull();
    expect(client.character.findFirst).toHaveBeenCalledWith({
      where: { campaignId: "academia", userId: "ana", status: "ACTIVE" },
      select: { id: true },
    });
  });

  it("countUnassignedEntries splits entries without a character by kind", async () => {
    db.diceEvent.groupBy.mockResolvedValue([{ kind: "FUMBLE", _count: { _all: 3 } }]);

    await expect(countUnassignedEntries("academia", "ana")).resolves.toEqual({ critical: 0, fumble: 3 });
  });

  it("countUnassignedEntriesByPlayer groups the counts per campaign and player", async () => {
    db.diceEvent.groupBy.mockResolvedValue([
      { campaignId: "academia", userId: "ana", kind: "CRITICAL", _count: { _all: 26 } },
      { campaignId: "academia", userId: "ana", kind: "FUMBLE", _count: { _all: 8 } },
      { campaignId: "orden", userId: "ana", kind: "FUMBLE", _count: { _all: 1 } },
    ]);

    const counts = await countUnassignedEntriesByPlayer({ userId: "ana" });

    expect(Object.fromEntries(counts)).toEqual({
      "academia:ana": { critical: 26, fumble: 8 },
      "orden:ana": { critical: 0, fumble: 1 },
    });
    expect(db.diceEvent.groupBy.mock.calls[0][0].where).toEqual({ characterId: null, userId: "ana" });
  });

  it("listCharacters flattens rows with ISO dates and entry counts", async () => {
    db.character.findMany.mockResolvedValue([
      {
        id: "c1",
        campaignId: "academia",
        userId: "ana",
        user: { name: "Ana" },
        name: "Shallan",
        concept: null,
        status: "FALLEN",
        epitaph: null,
        startedAt: new Date("2026-11-01T18:00:00Z"),
        endedAt: new Date("2026-11-20T21:00:00Z"),
        _count: { diceEvents: 4 },
      },
    ]);

    await expect(listCharacters("academia")).resolves.toEqual([
      expect.objectContaining({
        userName: "Ana",
        status: "FALLEN",
        startedAt: "2026-11-01T18:00:00.000Z",
        endedAt: "2026-11-20T21:00:00.000Z",
        eventCount: 4,
      }),
    ]);
  });
});

it("answers unknown and logs when the database fails", async () => {
  db.$transaction.mockRejectedValue(new Error("boom"));

  await expect(createCharacter("academia", "ana", { userId: "ana", name: "Shallan" })).resolves.toEqual({
    ok: false,
    error: "characters.errors.unknown",
  });
  expect(console.error).toHaveBeenCalledWith("[CHARACTERS/CREATE] Failed:", expect.any(Error));
});
