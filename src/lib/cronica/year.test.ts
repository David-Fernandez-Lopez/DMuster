import { createInstance } from "i18next";

import { getOptions } from "@/i18n/settings";
import { answerKey, type StatContext, type StatSession } from "@/lib/statistics/metrics";
import { visibleRolls, type StatRoll } from "@/lib/statistics/rolls";

import { archetypeMetrics, assignArchetypes, type ArchetypeInput } from "./archetypes";
import type { CronicaI18n } from "./types";
import { buildCronicaYear, type CronicaYearInput } from "./year";

// A small 2026: DMuster starts in August. Academia (AC) and Vampiro (VA) are run
// by Paola. Ana plays both; David only AC and has no rolls; Sergio joins VA in
// October (mid-year arrival, few games); Zoe is in AC but never played.

let es: CronicaI18n;
beforeAll(async () => {
  const instance = createInstance();
  await instance.init(getOptions("es"));
  es = { t: instance.getFixedT("es"), locale: "es" };
});

const member = (userId: string, name: string, isDm = false, joinedDay = "2026-08-01") => ({ userId, name, isDm, joinedDay });

const campaigns: StatContext["campaigns"] = [
  {
    id: "ac",
    tag: "AC",
    name: "Academia",
    colorSlot: 0,
    archivedDay: null,
    next: null,
    members: [member("paola", "Paola", true), member("ana", "Ana"), member("david", "David"), member("zoe", "Zoe")],
  },
  {
    id: "va",
    tag: "VA",
    name: "Vampiro",
    colorSlot: 1,
    archivedDay: null,
    next: null,
    members: [member("paola", "Paola", true), member("ana", "Ana"), member("sergio", "Sergio", false, "2026-10-05")],
  },
];

let n = 0;
/**
 * A played session.
 *
 * @param {string} campaignId - Campaign id.
 * @param {string} date - "YYYY-MM-DD".
 * @param {string[]} attendeeIds - Who attended.
 * @param {Partial<StatSession>} [over] - Overrides.
 * @returns {StatSession} The session.
 */
function session(campaignId: string, date: string, attendeeIds: string[], over: Partial<StatSession> = {}): StatSession {
  n += 1;
  return {
    id: `s${n}`,
    campaignId,
    date,
    startTime: "17:00",
    durationMinutes: 240,
    status: "PLAYED",
    dmId: "paola",
    attendeeIds: ["paola", ...attendeeIds],
    forced: false,
    confirmedDay: date,
    cancelledDay: null,
    cancelCauseUserId: null,
    lateJoinerIds: [],
    ...over,
  };
}

const sessions: StatSession[] = [
  session("ac", "2026-08-07", ["ana", "david"]),
  session("ac", "2026-08-14", ["ana", "david"]),
  session("ac", "2026-08-21", ["ana", "david"]),
  session("ac", "2026-09-04", ["david"]),
  session("ac", "2026-09-11", ["ana"], { status: "CANCELED", forced: true, cancelCauseUserId: "david", cancelledDay: "2026-09-10" }),
  session("ac", "2026-10-12", ["ana", "david"], { durationMinutes: 300 }),
  session("va", "2026-10-17", ["ana", "sergio"]),
  session("va", "2026-10-24", ["ana", "sergio"]),
  session("ac", "2026-11-08", ["ana", "david"], { lateJoinerIds: ["ana"] }),
];

/**
 * A roll.
 *
 * @param {Partial<StatRoll>} over - Fields.
 * @returns {StatRoll} The roll.
 */
function roll(over: Partial<StatRoll>): StatRoll {
  n += 1;
  return {
    id: `r${n}`,
    campaignId: "ac",
    userId: "ana",
    characterId: null,
    kind: "CRITICAL",
    skill: { id: "per", key: "PERCEPTION", category: "SKILL", nameEs: "Percepción", nameEn: "Perception" },
    date: "2026-08-14",
    time: "19:00",
    createdById: "ana",
    imported: false,
    ...over,
  };
}
const stealth = { id: "sig", key: "STEALTH", category: "SKILL" as const, nameEs: "Sigilo", nameEn: "Stealth" };
const athletics = { id: "atl", key: "ATHLETICS", category: "SKILL" as const, nameEs: "Atletismo", nameEn: "Athletics" };

const allRolls: StatRoll[] = [
  roll({ characterId: "shallan" }),
  roll({ createdById: "david" }),
  roll({ kind: "FUMBLE", skill: stealth }),
  roll({ date: "2026-03-02", skill: athletics, imported: true }), // before DMuster: counts (P1)
  roll({ userId: "paola", createdById: "paola" }), // a DM's roll in a campaign that hides them
];
// The service gets the rolls through loadStatRolls, which applies showDmRolls.
const rolls = visibleRolls(allRolls, [
  { id: "ac", showDmRolls: false, roles: new Map([["paola", "DM"], ["ana", "PLAYER"], ["david", "PLAYER"], ["zoe", "PLAYER"]]) },
  { id: "va", showDmRolls: false, roles: new Map([["paola", "DM"], ["ana", "PLAYER"], ["sergio", "PLAYER"]]) },
]);

const answers: StatContext["answers"] = new Map();
for (const s of sessions.filter((x) => x.attendeeIds.includes("ana"))) {
  answers.set(answerKey("ana", s.date), { status: s.date === "2026-10-24" ? "ONLINE" : "YES", answeredDay: shift(s.date, -10) });
}
answers.set(answerKey("david", "2026-10-17"), { status: "NO", answeredDay: "2026-10-01" });
for (const uid of ["paola", "ana", "david", "sergio", "zoe"]) {
  answers.set(answerKey(uid, "2026-11-14"), { status: "YES", answeredDay: "2026-11-01" });
}

/**
 * A "YYYY-MM-DD" day moved by whole days.
 *
 * @param {string} iso - The day.
 * @param {number} days - Days to add.
 * @returns {string} The new day.
 */
function shift(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
}

const context: StatContext = {
  today: "2026-12-29",
  holidays: new Set(["2026-10-12"]),
  campaigns,
  answers,
  names: new Map([
    ["paola", "Paola"],
    ["ana", "Ana"],
    ["david", "David"],
    ["sergio", "Sergio"],
    ["zoe", "Zoe"],
  ]),
};

/**
 * The chronicle of a user from the fixture.
 *
 * @param {string} userId - Who.
 * @param {Partial<CronicaYearInput>} [over] - Overrides.
 * @returns {ReturnType<typeof buildCronicaYear>} Their year.
 */
function yearOf(userId: string, over: Partial<CronicaYearInput> = {}) {
  return buildCronicaYear({ userId, year: 2026, today: context.today, sessions, context, rolls, locale: "es", i18n: es, ...over });
}

describe("buildCronicaYear · Ana", () => {
  const ana = () => yearOf("ana")!.player;

  it("counts her games, hours and attendance since DMuster began (no mid-year arrival)", () => {
    expect(ana()).toMatchObject({ games: 7, hours: 29, of: 8, pct: 88, sinceMonth: null, joinMonth: 7, master: false });
  });

  it("lists her campaigns, the year map and her tied record months", () => {
    expect(ana().camps).toEqual([
      { tag: "AC", games: 5, directed: 0 },
      { tag: "VA", games: 2, directed: 0 },
    ]);
    expect(ana()).toMatchObject({ top: ["AC"], topN: 5, recordMonths: [7, 9], recordN: 3 });
    expect(ana().dates).toMatchObject({ "2026-08-07": 1, "2026-10-12": 1 });
    expect(ana().dates["2026-09-11"]).toBeUndefined(); // cancelled
  });

  it("finds her longest streak of weeks and no second one under three weeks", () => {
    expect(ana()).toMatchObject({ streak: 3, streakFrom: "2026-08-07", streakTo: "2026-08-21", streakNote: null });
  });

  it("names her most frequent company, where, and the next two", () => {
    expect(ana()).toMatchObject({
      mates: ["Paola"],
      mateN: 7,
      mateCamp: "AC",
      others: [
        { name: "David", count: 5 },
        { name: "Sergio", count: 2 },
      ],
    });
  });

  it("counts all her 2026 rolls, imported and credited to a character included", () => {
    expect(ana().dice).toEqual({ crit: 3, fum: 1, star: "Percepción", nem: "Sigilo" });
    expect(ana().night).toEqual({ date: "2026-08-14", holiday: false, crit: 2, fum: 1, tag: "AC" });
  });
});

describe("buildCronicaYear · special cases", () => {
  it("a DM: «Tras la pantalla», and their hidden rolls do not count", () => {
    const paola = yearOf("paola")!.player;
    expect(paola).toMatchObject({ master: true, masterTag: "AC", masterCount: 6, masterHours: 25, games: 8 });
    expect(paola.dice).toBeNull();
  });

  it("a non-DM has no «Tras la pantalla»", () => {
    expect(yearOf("david")!.player).toMatchObject({ master: false, masterTag: null, masterCount: 0 });
  });

  it("a mid-year arrival with few games", () => {
    const sergio = yearOf("sergio")!.player;
    expect(sergio).toMatchObject({ games: 2, sinceMonth: 9, joinMonth: 9, pct: 100, of: 2 });
  });

  it("no rolls: no dice and no wildest night", () => {
    const david = yearOf("david")!.player;
    expect(david.dice).toBeNull();
    expect(david.night).toBeNull();
  });

  it("no games: an empty year without an archetype", () => {
    const zoe = yearOf("zoe")!.player;
    expect(zoe).toMatchObject({ games: 0, arch: null, alt: [], dice: null });
  });

  it("a membership younger than the player's games does not make them a late arrival", () => {
    const rejoined = campaigns.map((c) => ({
      ...c,
      members: c.members.map((m) => (m.userId === "ana" ? { ...m, joinedDay: "2026-11-30" } : m)),
    }));
    const ana = yearOf("ana", { context: { ...context, campaigns: rejoined } })!.player;
    expect(ana).toMatchObject({ sinceMonth: null, of: 8, pct: 88 });
  });

  it("someone in no campaign has no chronicle", () => {
    expect(yearOf("nobody")).toBeNull();
  });
});

describe("buildCronicaYear · the group", () => {
  it("meetings, most played campaign, month and weekday, the longest session and Saturdays everyone could play", () => {
    const { group } = yearOf("ana")!;
    expect(group).toEqual({
      year: 2026,
      meetings: 8,
      topCampaign: { tag: "AC", count: 6 },
      topMonth: { month: 7, count: 3 },
      topWeekday: { weekday: 5, pct: 50 },
      epicSession: { hours: 5, date: "2026-10-12" },
      allFreeSaturdays: 1,
      startMonth: 7,
    });
  });

  it("gives campaign names and their light colour, and the year's holidays", () => {
    const year = yearOf("ana")!;
    expect(year.campaigns.AC.name).toBe("Academia");
    expect(year.campaigns.AC.color).toMatch(/^oklch\(/);
    expect(year.holidays).toEqual(["2026-10-12"]);
  });

  it("never carries a No, a cancellation cause or a forced session", () => {
    const json = JSON.stringify(yearOf("ana"));
    expect(json).not.toMatch(/"NO"|cancelCause|forced/);
    expect(json).not.toContain("2026-09-11");
  });
});

describe("buildCronicaYear · frozen in 2026", () => {
  // CR-09: the chronicle stays reachable after the entry period, and 2027 must not change it.
  const later: StatContext = {
    ...context,
    today: "2027-03-10",
    campaigns: [
      ...campaigns.map((c) => (c.id === "ac" ? { ...c, members: [...c.members, member("newbie", "Newbie", false, "2027-02-01")] } : c)),
      { id: "nw", tag: "NW", name: "Nueva", colorSlot: 2, archivedDay: null, next: null, members: [member("paola", "Paola", true, "2027-01-15"), member("ana", "Ana", false, "2027-01-15")] },
    ],
  };
  const laterSessions = [
    ...sessions,
    session("ac", "2027-01-09", ["ana", "david"]),
    session("nw", "2027-02-06", ["ana"]),
  ];
  const laterRolls = [...rolls, roll({ date: "2027-01-09", kind: "FUMBLE" })];
  const inMarch2027 = (userId: string) =>
    buildCronicaYear({ userId, year: 2026, today: later.today, sessions: laterSessions, context: later, rolls: laterRolls, locale: "es", i18n: es });

  it("gives exactly the same chronicle after the year ends, whatever 2027 adds", () => {
    for (const user of ["ana", "david", "paola", "sergio"]) {
      expect(JSON.stringify(inMarch2027(user))).toBe(JSON.stringify(yearOf(user)));
    }
  });

  it("gives none to someone who joined after the year", () => {
    expect(inMarch2027("newbie")).toBeNull();
  });
});

describe("archetypes (P2)", () => {
  const base: ArchetypeInput = { userId: "x", games: 5, of: 10, pct: 50, leadDays: 0, lateJoins: 0, campaigns: 1, crit: 0, fum: 0, logged: 0, online: 0 };

  it("measures each archetype as agreed", () => {
    expect(archetypeMetrics({ ...base, crit: 12, fum: 4 })).toMatchObject({ fiel: 50, bendecido: 3 });
    expect(archetypeMetrics({ ...base, crit: 6, fum: 2 }).bendecido).toBe(0); // under 10 rolls
  });

  it("normalises within the group and breaks ties with the least repeated archetype", () => {
    const players = [
      { ...base, userId: "a", pct: 100, campaigns: 2 },
      { ...base, userId: "b", pct: 100, campaigns: 2 },
      { ...base, userId: "c", pct: 50, logged: 9 },
    ];
    const result = assignArchetypes(players, es);

    expect(result.get("a")?.kind).toBe("fiel"); // fiel and trotamundos tie at 1: prototype order
    expect(result.get("b")?.kind).toBe("trotamundos"); // same tie: the one not used yet
    expect(result.get("c")?.kind).toBe("cronista");
    expect(result.get("a")?.alt).toEqual(["trotamundos"]);
  });

  it("writes the why with the player's own figures", () => {
    const result = assignArchetypes([{ ...base, userId: "a", games: 41, of: 52, pct: 79 }], es);
    expect(result.get("a")?.why).toBe(
      "Estuviste en 41 de las 52 partidas de tus campañas. Cuando la mesa se ponía, ahí estabas.",
    );
  });

  it("gives everyone with games an archetype in the real year", () => {
    for (const uid of ["paola", "ana", "david", "sergio"]) {
      expect(yearOf(uid)!.player.arch).not.toBeNull();
    }
  });
});
