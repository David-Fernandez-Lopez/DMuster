import { buildTableSummary, suggestedSkills } from "@/lib/rollsSummary";
import type { DiceEventCampaignContext, DiceEventRow } from "@/lib/diceEventService";

// RW-18 · «La mesa»: what each card counts, in which order, and what smiles on or betrays a player.

let id = 0;
/** A roll; `skill` is "KEY" or "KEY:CONDITION". */
function roll(
  userId: string,
  kind: "CRITICAL" | "FUMBLE",
  skill: string,
  extra: Partial<DiceEventRow> = {},
): DiceEventRow {
  const [key, category = "SKILL"] = skill.split(":");
  return {
    id: `r${++id}`,
    userId,
    userName: userId,
    kind,
    skill: { id: key, key, category, nameEs: key, nameEn: key, allowsDetail: false, requiresDetail: false },
    detail: null,
    date: "2026-11-01",
    time: null,
    character: null,
    ...extra,
  } as DiceEventRow;
}

const member = (userId: string, character: string | null = null, role: "DM" | "PLAYER" = "PLAYER") =>
  ({
    userId,
    name: userId,
    role,
    character: character ? { id: character, name: character, concept: null } : null,
  }) as DiceEventCampaignContext["members"][number];

const fallen = { id: "k", name: "Kaladin", status: "FALLEN" as const };
const teft = { id: "t", name: "Teft", status: "ACTIVE" as const };

describe("buildTableSummary", () => {
  it("counts the active character's rolls and those without one; a closed character gets its own line", () => {
    const rows = [
      roll("sergio", "CRITICAL", "MED", { character: teft }),
      roll("sergio", "CRITICAL", "MED"),
      roll("sergio", "CRITICAL", "ATH", { character: fallen }),
      roll("sergio", "FUMBLE", "ATH", { character: fallen }),
    ];
    const { cards, closed } = buildTableSummary(rows, [member("sergio", "Teft")]);
    expect(cards[0]).toMatchObject({ characterName: "Teft", critical: 2, fumble: 0, betrays: null });
    expect(cards[0].smiles?.skill.key).toBe("MED");
    expect(closed).toEqual([
      { characterId: "k", name: "Kaladin", playerName: "sergio", status: "FALLEN", critical: 1, fumble: 1 },
    ]);
  });

  it("orders by what heads the card, never by score, and keeps members with no rolls", () => {
    const rows = [roll("ana", "CRITICAL", "A"), roll("ana", "CRITICAL", "A")];
    const { cards } = buildTableSummary(rows, [member("ana", "Shallan"), member("diego", "Adolin"), member("marcos")]);
    expect(cards.map((card) => card.characterName ?? card.name)).toEqual(["Adolin", "marcos", "Shallan"]);
    expect(cards[0]).toMatchObject({ critical: 0, fumble: 0, smiles: null });
  });

  it("ignores conditions, tells details apart and gives a tie to the latest", () => {
    const rows = [
      roll("ana", "FUMBLE", "DYING:CONDITION"),
      roll("ana", "FUMBLE", "DYING:CONDITION"),
      roll("ana", "FUMBLE", "LORE", { detail: "GUILD", date: "2026-11-01" }),
      roll("ana", "FUMBLE", "LORE", { detail: "SEA", date: "2026-11-02" }),
    ];
    const { cards } = buildTableSummary(rows, [member("ana")]);
    expect(cards[0].fumble).toBe(4);
    expect(cards[0].betrays?.detail).toBe("SEA");
  });

  it("leaves out whoever is not a selectable member (a hidden DM)", () => {
    const { cards } = buildTableSummary([roll("dm", "CRITICAL", "A")], [member("ana")]);
    expect(cards.map((card) => card.userId)).toEqual(["ana"]);
  });
});

describe("suggestedSkills", () => {
  it("is each player's most logged skill", () => {
    const rows = [roll("ana", "CRITICAL", "A"), roll("ana", "FUMBLE", "B"), roll("ana", "CRITICAL", "B")];
    expect(suggestedSkills(rows)).toEqual({ ana: "B" });
    expect(suggestedSkills([])).toEqual({});
  });
});
