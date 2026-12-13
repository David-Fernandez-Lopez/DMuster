// Seeds the throwaway end-to-end database with a small, believable group:
// six campaigns, Paola as DM of two of them, Ana as a plain player, answers
// for the coming weekends, one confirmed session ahead and one played, a
// holiday, a few critical/fumble entries and some characters (one fallen). Dates are relative to today so
// the calendar never comes out empty.
//
// It is NOT the production bootstrap (prisma/seed.ts) and refuses to run
// against anything but a local database whose name ends in `_e2e`.
// Run through `scripts/e2e-db.sh up`, which recreates the database first.
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

import {
  AvailabilityStatus,
  CampaignRole,
  DiceEventKind,
  PrismaClient,
} from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/passwordHash";
import { E2E_DATABASE_URL, E2E_PASSWORD } from "./env";

/** When the e2e group joined its campaigns: the month DMuster began. */
const SINCE_AUGUST = new Date("2026-08-01T10:00:00Z");

/** Members of the e2e group, keyed by a short handle. */
const PEOPLE = {
  paola: "Paola",
  ana: "Ana",
  david: "David",
  adri: "Adri",
  sergio: "Sergio",
  patri: "Patri",
} as const;
type Person = keyof typeof PEOPLE;

interface CampaignSpec {
  key: string;
  name: string;
  tag: string;
  system: string;
  dms: Person[];
  players: Person[];
  description?: string;
  showDmRolls?: boolean;
}

/** Six campaigns: Paola runs Academia and Vampiro, Ana plays in three. */
const CAMPAIGNS: CampaignSpec[] = [
  {
    key: "academia",
    name: "Academia",
    tag: "AC",
    system: "pathfinder-2e",
    dms: ["paola"],
    players: ["ana", "david", "adri", "patri"],
    description: "Una escuela de magia con más secretos que alumnos.",
  },
  {
    key: "vampiro",
    name: "Vampiro",
    tag: "VA",
    system: "vampiro-v5",
    dms: ["paola"],
    players: ["ana", "sergio", "david"],
  },
  { key: "orden", name: "La Orden", tag: "OR", system: "pathfinder-2e", dms: ["david"], players: ["paola", "adri", "sergio", "patri"] },
  { key: "cyberPunk", name: "CyberPunk", tag: "CP", system: "stormlight-rpg", dms: ["adri"], players: ["paola", "david", "sergio"] },
  { key: "poulard", name: "Poulard", tag: "PO", system: "pathfinder-2e", dms: ["patri"], players: ["paola", "ana", "david", "adri"] },
  { key: "verkko", name: "Verkko", tag: "VE", system: "stormlight-rpg", dms: ["sergio"], players: ["paola", "david", "adri", "patri"], showDmRolls: true },
];

/**
 * Builds the MariaDB driver adapter, refusing any database that is not the
 * local e2e one so a stray DATABASE_URL can never seed a real deployment.
 *
 * @param {string} databaseUrl - MySQL connection string.
 * @returns {PrismaMariaDb} Driver adapter for PrismaClient.
 * @throws {Error} When the URL is not a local `*_e2e` database.
 */
function createAdapter(databaseUrl: string): PrismaMariaDb {
  const url = new URL(databaseUrl);
  const database = url.pathname.replace(/^\//, "");
  const local = url.hostname === "127.0.0.1" || url.hostname === "localhost";
  if (!local || !database.endsWith("_e2e")) {
    throw new Error(`Refusing to seed ${url.hostname}/${database}: only a local *_e2e database.`);
  }
  return new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    allowPublicKeyRetrieval: true,
    connectionLimit: 5,
  });
}

/**
 * Today's calendar date in Madrid as a UTC-midnight Date (how @db.Date
 * columns are written).
 *
 * @returns {Date} Today at 00:00 UTC.
 */
function today(): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
  return new Date(`${ymd}T00:00:00Z`);
}

/**
 * Adds whole days to a UTC-midnight date.
 *
 * @param {Date} date - Start date.
 * @param {number} days - Days to add (may be negative).
 * @returns {Date} The shifted date.
 */
function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/**
 * Lists the next Fridays, Saturdays and Sundays from `from` on (inclusive).
 *
 * @param {Date} from - First day to consider.
 * @param {number} count - How many days to return.
 * @returns {Date[]} Weekend days in order.
 */
function nextWeekendDays(from: Date, count: number): Date[] {
  const days: Date[] = [];
  for (let d = from; days.length < count; d = addDays(d, 1)) {
    if ([0, 5, 6].includes(d.getUTCDay())) days.push(d);
  }
  return days;
}

/**
 * Seed entry point: creates the people, campaigns, answers, sessions, holiday
 * and dice log in one transaction.
 *
 * @throws {Error} If the database is not the e2e one or not empty.
 */
async function main(): Promise<void> {
  const prisma = new PrismaClient({ adapter: createAdapter(process.env.DATABASE_URL ?? E2E_DATABASE_URL) });

  try {
    if ((await prisma.user.count()) > 0) {
      throw new Error("The e2e database is not empty; run scripts/e2e-db.sh up to recreate it.");
    }

    const systems = await prisma.roleSystem.findMany({ include: { skills: { where: { active: true } } } });
    const systemByKey = new Map(systems.map((s) => [s.key, s]));
    const password = await hashPassword(E2E_PASSWORD);
    const now = today();

    await prisma.$transaction(async (tx) => {
      const users = {} as Record<Person, string>;
      for (const [handle, name] of Object.entries(PEOPLE) as [Person, string][]) {
        // The companion fairy (FA-01) flies at random: off for every seeded account, so the other specs and the screenshots stay
        // deterministic. e2e/fairy.spec.ts switches it on for David, whom no other spec signs in as.
        const user = await tx.user.create({ data: { name, email: `${handle}@e2e.test`, password, fairyEnabled: false } });
        users[handle] = user.id;
      }

      const campaigns: Record<string, { id: string; spec: CampaignSpec }> = {};
      for (const [slot, spec] of CAMPAIGNS.entries()) {
        const system = systemByKey.get(spec.system);
        if (!system) throw new Error(`Catalogue ${spec.system} is missing: run catalog:sync first.`);
        const campaign = await tx.campaign.create({
          data: {
            name: spec.name,
            tag: spec.tag,
            description: spec.description,
            colorSlot: slot,
            systemId: system.id,
            showDmRolls: spec.showDmRolls ?? false,
            createdById: users[spec.dms[0]],
            players: {
              create: [
                // Members since DMuster began (August), like the real group.
                ...spec.dms.map((p) => ({ userId: users[p], role: CampaignRole.DM, createdAt: SINCE_AUGUST })),
                ...spec.players.map((p) => ({ userId: users[p], role: CampaignRole.PLAYER, createdAt: SINCE_AUGUST })),
              ],
            },
          },
        });
        campaigns[spec.key] = { id: campaign.id, spec };
      }

      // A weekday holiday about ten days ahead, added by Paola.
      let holiday = addDays(now, 10);
      while ([0, 5, 6].includes(holiday.getUTCDay())) holiday = addDays(holiday, 1);
      await tx.holiday.create({ data: { date: holiday, createdById: users.paola } });

      // Answers for the next six weekend days. Ana leaves the last ones pending
      // so "Mi disponibilidad" has something to answer.
      const days = nextWeekendDays(now, 6);
      const plan: Record<Person, (AvailabilityStatus | null)[]> = {
        paola: ["YES", "YES", "ONLINE", "MAYBE", "YES", "NO"],
        ana: ["YES", "MAYBE", "YES", null, null, null],
        david: ["YES", "YES", "YES", "YES", "NO", "YES"],
        adri: ["YES", "NO", "ONLINE", "YES", "YES", null],
        sergio: ["YES", "YES", "YES", "MAYBE", "YES", "YES"],
        patri: ["YES", "YES", "NO", "YES", null, "YES"],
      };
      for (const [person, answers] of Object.entries(plan) as [Person, (AvailabilityStatus | null)[]][]) {
        for (const [i, status] of answers.entries()) {
          if (status) await tx.availability.create({ data: { date: days[i], userId: users[person], status } });
        }
      }

      // Academia is confirmed on the first weekend day ahead, and was played two weeks ago.
      const academia = campaigns.academia;
      const academiaMembers = [...academia.spec.dms, ...academia.spec.players].map((p) => users[p]);
      const upcoming = await tx.confirmedSession.create({
        data: {
          campaignId: academia.id,
          date: days[0],
          activeDate: days[0],
          startTime: "17:00",
          durationMinutes: 240,
          confirmedById: users.paola,
          attendees: { create: academiaMembers.map((userId) => ({ userId })) },
        },
      });
      const playedDate = addDays(days[0], -14);
      const played = await tx.confirmedSession.create({
        data: {
          campaignId: academia.id,
          date: playedDate,
          activeDate: playedDate,
          startTime: "17:00",
          durationMinutes: 240,
          confirmedById: users.paola,
          attendees: { create: academiaMembers.map((userId) => ({ userId })) },
        },
      });

      // Characters in Academia: David's Kaladin fell and Teft took over; Adri
      // plays Lift. Ana has none yet (the characters spec creates hers).
      const kaladin = await tx.character.create({
        data: {
          campaignId: academia.id,
          userId: users.david,
          name: "Kaladin",
          concept: "Lancero del Puente Cuatro",
          status: "FALLEN",
          epitaph: "Protegió a quien no podía protegerse.",
          startedAt: addDays(now, -120),
          endedAt: addDays(now, -20),
          createdById: users.david,
        },
      });
      await tx.character.create({
        data: { campaignId: academia.id, userId: users.david, name: "Teft", startedAt: addDays(now, -20), createdById: users.david },
      });
      await tx.character.create({
        data: { campaignId: academia.id, userId: users.adri, name: "Lift", concept: "Bailarina del viento", createdById: users.adri },
      });

      // An autumn of play for the Crónica (CR-03): Academia every other Friday
      // from August and Vampiro every other Saturday from September, up to two
      // weeks ago, with everyone's "Sí" answered a week ahead.
      const autumnEnd = addDays(now, -14);
      const autumn: { campaign: { id: string; spec: CampaignSpec }; date: Date }[] = [];
      for (let d = new Date("2026-08-07T00:00:00Z"); d < autumnEnd; d = addDays(d, 14)) {
        autumn.push({ campaign: academia, date: d });
      }
      for (let d = new Date("2026-09-05T00:00:00Z"); d < autumnEnd; d = addDays(d, 14)) {
        autumn.push({ campaign: campaigns.vampiro, date: d });
      }
      for (const { campaign, date } of autumn) {
        if (date.getTime() === playedDate.getTime() && campaign === academia) continue;
        const members = [...campaign.spec.dms, ...campaign.spec.players];
        await tx.confirmedSession.create({
          data: {
            campaignId: campaign.id,
            date,
            activeDate: date,
            startTime: "17:00",
            durationMinutes: 240,
            confirmedById: users[campaign.spec.dms[0]],
            attendees: { create: members.map((p) => ({ userId: users[p] })) },
          },
        });
        for (const p of members) {
          await tx.availability.upsert({
            where: { date_userId: { date, userId: users[p] } },
            update: {},
            create: { date, userId: users[p], status: "YES", createdAt: addDays(date, -7), updatedAt: addDays(date, -7) },
          });
        }
      }

      // A first arc and a few rolls in Academia, plus one in Vampiro.
      const arc = await tx.campaignArc.create({ data: { campaignId: academia.id, number: 1, name: "El examen" } });
      const skillOf = (systemKey: string, key: string) => {
        const skill = systemByKey.get(systemKey)?.skills.find((s) => s.key === key);
        if (!skill) throw new Error(`Skill ${key} missing in ${systemKey}.`);
        return skill.id;
      };
      const rolls: [Person, DiceEventKind, string, string][] = [
        ["ana", "CRITICAL", "PERCEPTION", "18:12"],
        ["david", "FUMBLE", "ATHLETICS", "18:40"],
        ["adri", "CRITICAL", "STEALTH", "19:05"],
        ["ana", "FUMBLE", "DYING", "20:31"],
        ["patri", "CRITICAL", "ATHLETICS", "20:55"],
      ];
      for (const [person, kind, key, time] of rolls) {
        await tx.diceEvent.create({
          data: {
            campaignId: academia.id,
            userId: users[person],
            characterId: person === "david" ? kaladin.id : null,
            kind,
            skillId: skillOf("pathfinder-2e", key),
            date: playedDate,
            time,
            arcId: arc.id,
            sessionId: played.id,
            createdById: users.paola,
          },
        });
      }
      await tx.diceEvent.create({
        data: {
          campaignId: campaigns.vampiro.id,
          userId: users.ana,
          kind: "CRITICAL",
          skillId: skillOf("vampiro-v5", "BRAWL"),
          date: addDays(now, -7),
          time: "22:10",
          createdById: users.ana,
        },
      });

      console.log(`[E2E-SEED] ${Object.keys(users).length} users, ${CAMPAIGNS.length} campaigns, session ${upcoming.id}.`);
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("[E2E-SEED] Seeding failed:", error);
  process.exitCode = 1;
});
