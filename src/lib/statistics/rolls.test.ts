import { filterRolls, rollsOfPlayer, visibleRolls, type RollVisibility, type StatRoll } from "./rolls";

const PERCEPTION = { id: "sk-per", key: "PERCEPTION", category: "SKILL" as const, nameEs: "Percepción", nameEn: "Perception" };

let n = 0;
/**
 * Builds a roll with sensible defaults.
 *
 * @param {Partial<StatRoll>} over - Fields to override.
 * @returns {StatRoll} The roll.
 */
function roll(over: Partial<StatRoll>): StatRoll {
  n += 1;
  return {
    id: `r${n}`,
    campaignId: "academia",
    userId: "ana",
    characterId: null,
    kind: "CRITICAL",
    skill: PERCEPTION,
    date: "2026-11-01",
    time: null,
    createdById: "ana",
    imported: false,
    ...over,
  };
}

/** Academia hides its DMs' rolls; Verkko shows them. Paola runs Academia and plays Verkko. */
const campaigns: RollVisibility[] = [
  {
    id: "academia",
    showDmRolls: false,
    roles: new Map([
      ["paola", "DM"],
      ["ana", "PLAYER"],
      ["david", "PLAYER"],
    ]),
  },
  {
    id: "verkko",
    showDmRolls: true,
    roles: new Map([
      ["sergio", "DM"],
      ["paola", "PLAYER"],
    ]),
  },
];

describe("rollsOfPlayer and characters", () => {
  const withCharacters = [
    roll({ userId: "ana", characterId: "shallan" }), // Shallan, fallen
    roll({ userId: "ana", characterId: "velo" }), // Velo, active
    roll({ userId: "ana", characterId: null }), // before she had one
    roll({ userId: "david", characterId: "kaladin" }), // Kaladin, fallen
    roll({ userId: "david", characterId: "teft" }), // Teft, active
  ];

  it("keeps every roll of a player as theirs, whatever character it is credited to", () => {
    expect(rollsOfPlayer(withCharacters, "ana").map((r) => r.characterId)).toEqual(["shallan", "velo", null]);
    expect(rollsOfPlayer(withCharacters, "david").map((r) => r.characterId)).toEqual(["kaladin", "teft"]);
  });

  it("gives the same rolls with no characters at all", () => {
    const withoutCharacters = withCharacters.map((r) => ({ ...r, characterId: null }));

    expect(rollsOfPlayer(withoutCharacters, "ana").map((r) => r.id)).toEqual(
      rollsOfPlayer(withCharacters, "ana").map((r) => r.id),
    );
    expect(rollsOfPlayer(withoutCharacters, "david")).toHaveLength(2);
  });

  it("never counts someone else's roll, even one they logged", () => {
    const loggedForAna = roll({ userId: "ana", createdById: "david" });

    expect(rollsOfPlayer([loggedForAna], "david")).toEqual([]);
    expect(rollsOfPlayer([loggedForAna], "ana")).toEqual([loggedForAna]);
  });
});

describe("visibleRolls", () => {
  it("leaves out a DM's rolls where the campaign hides them, and keeps them where it shows them", () => {
    const rolls = [
      roll({ campaignId: "academia", userId: "paola" }), // DM, hidden
      roll({ campaignId: "verkko", userId: "sergio" }), // DM, shown
      roll({ campaignId: "academia", userId: "ana" }),
    ];

    expect(visibleRolls(rolls, campaigns).map((r) => [r.campaignId, r.userId])).toEqual([
      ["verkko", "sergio"],
      ["academia", "ana"],
    ]);
  });

  it("treats roles per campaign: a DM in one keeps her rolls as a player in another", () => {
    const rolls = [roll({ campaignId: "academia", userId: "paola" }), roll({ campaignId: "verkko", userId: "paola" })];

    expect(rollsOfPlayer(visibleRolls(rolls, campaigns), "paola").map((r) => r.campaignId)).toEqual(["verkko"]);
  });

  it("keeps the rolls of someone who has left, and of an unknown campaign", () => {
    const rolls = [roll({ campaignId: "academia", userId: "patri" }), roll({ campaignId: "other", userId: "paola" })];

    expect(visibleRolls(rolls, campaigns)).toEqual(rolls);
  });
});

describe("filterRolls", () => {
  const rolls = [
    roll({ date: "2025-12-31" }),
    roll({ date: "2026-01-01", campaignId: "verkko" }),
    roll({ date: "2026-06-15", imported: true }),
    roll({ date: "2026-12-27" }),
    roll({ date: "2026-12-28" }),
  ];

  it("keeps a period with both ends included", () => {
    expect(filterRolls(rolls, { from: "2026-01-01", to: "2026-12-27" }).map((r) => r.date)).toEqual([
      "2026-01-01",
      "2026-06-15",
      "2026-12-27",
    ]);
  });

  it("narrows to some campaigns and can leave out the imported entries", () => {
    expect(filterRolls(rolls, { campaignIds: ["verkko"] }).map((r) => r.date)).toEqual(["2026-01-01"]);
    expect(filterRolls(rolls, { excludeImported: true })).toHaveLength(4);
  });

  it("keeps everything with no filter", () => {
    expect(filterRolls(rolls, {})).toEqual(rolls);
  });
});
