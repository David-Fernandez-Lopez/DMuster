import { campaignLightColor } from "@/lib/campaignColor";
import { answerKey, type StatContext, type StatSession } from "@/lib/statistics/metrics";
import { rollsOfPlayer, type StatRoll } from "@/lib/statistics/rolls";

import { assignArchetypes, type ArchetypeInput } from "./archetypes";
import { monthName } from "./format";
import type { CampaignDirectory, CronicaGroup, CronicaI18n, CronicaPlayer } from "./types";

/** Everything the year is computed from; all of it already loaded (no database here). */
export type CronicaYearInput = {
  userId: string;
  year: number;
  /** "YYYY-MM-DD", in the app's timezone. */
  today: string;
  sessions: StatSession[];
  context: StatContext;
  /** The year's countable rolls (`loadStatRolls`), imported ones included (P1). */
  rolls: StatRoll[];
  /** Skill names come in the viewer's language. */
  locale: "es" | "en";
  i18n: CronicaI18n;
};

/** One player's chronicle and what the screens need around it. */
export type CronicaYear = {
  player: CronicaPlayer;
  group: CronicaGroup;
  campaigns: CampaignDirectory;
  /** The year's holidays, "YYYY-MM-DD" (the year map). */
  holidays: string[];
};

/** Last day the chronicle covers (28 December), a snapshot taken before it opens on 29 December. */
const LAST_DAY = "12-28";
/** A second streak is told only from this length. */
const SECOND_STREAK_MIN_WEEKS = 3;

/**
 * Week counter of a "YYYY-MM-DD" day (weeks start on Monday), as the year map counts them.
 *
 * @param {string} iso - The day.
 * @returns {number} A week number, consecutive across years.
 */
function weekOf(iso: string): number {
  return Math.floor((Date.parse(`${iso}T00:00:00Z`) / 864e5 + 3) / 7);
}

/**
 * Month index (0–11) of a "YYYY-MM-DD" day.
 *
 * @param {string} iso - The day.
 * @returns {number} The month.
 */
function monthOf(iso: string): number {
  return Number(iso.slice(5, 7)) - 1;
}

/**
 * Whole days from one "YYYY-MM-DD" to another.
 *
 * @param {string} from - First day.
 * @param {string} to - Second day.
 * @returns {number} `to - from` in days.
 */
function daysFrom(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
}

/**
 * Counts items by key.
 *
 * @template T
 * @param {T[]} items - What to count.
 * @param {(item: T) => string} key - The key of each item.
 * @returns {Map<string, number>} Count per key, in first-seen order.
 */
function countBy<T>(items: T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}

/**
 * Keys with the highest count (several on a tie), and that count.
 *
 * @param {Map<string, number>} counts - Counts per key.
 * @returns {{ keys: string[]; n: number }} The winners.
 */
function topOf(counts: Map<string, number>): { keys: string[]; n: number } {
  const n = Math.max(0, ...counts.values());
  return { keys: n > 0 ? [...counts].filter(([, c]) => c === n).map(([k]) => k) : [], n };
}

/**
 * Runs of consecutive weeks with at least one game, longest first (earliest on a tie).
 *
 * @param {string[]} days - Days with a game, any order.
 * @returns {{ weeks: number; from: string; to: string }[]} The runs.
 */
function weekRunsOf(days: string[]): { weeks: number; from: string; to: string }[] {
  const sorted = [...new Set(days)].sort();
  const runs: { weeks: number; from: string; to: string; last: number }[] = [];
  for (const day of sorted) {
    const week = weekOf(day);
    const run = runs.at(-1);
    if (run && week === run.last) run.to = day;
    else if (run && week === run.last + 1) {
      run.weeks += 1;
      run.last = week;
      run.to = day;
    } else runs.push({ weeks: 1, from: day, to: day, last: week });
  }
  return runs
    .map(({ weeks, from, to }) => ({ weeks, from, to }))
    .sort((a, b) => b.weeks - a.weeks || a.from.localeCompare(b.from));
}

/**
 * Builds one player's chronicle from loaded data (pure). Definitions follow the
 * handoff and the decisions taken for DMuster:
 * - the year runs from the month of the group's first game (DMuster was born in
 *   August) to 28 December or today; only someone who joined a campaign after
 *   that month "arrived mid-year";
 * - a game played is an active session in that span, up to today, that the
 *   player attended or ran as a DM of that campaign;
 * - rolls are the player's own, matched by who rolled them (never by character),
 *   imported ones included;
 * - nothing that points at anyone (No answers, cancellation causes, forced
 *   sessions) reaches the output.
 *
 * @param {CronicaYearInput} input - Loaded data.
 * @returns {CronicaYear | null} The chronicle, or null if the user is in no campaign.
 */
export function buildCronicaYear(input: CronicaYearInput): CronicaYear | null {
  const { userId, year, today, sessions, locale, i18n } = input;
  // Frozen at the year's end, so a later year can never change it: only rolls of
  // this year count, and whoever joins a campaign afterwards is not in it (and
  // has no chronicle); a campaign with nobody by then is not in the directory.
  const rolls = input.rolls.filter((r) => r.date.startsWith(`${year}-`));
  const context = {
    ...input.context,
    campaigns: input.context.campaigns
      .map((c) => ({ ...c, members: c.members.filter((m) => m.joinedDay <= `${year}-12-31`) }))
      .filter((c) => c.members.length > 0),
  };
  const memberships = context.campaigns.filter((c) => c.members.some((m) => m.userId === userId));
  if (memberships.length === 0) return null;

  // ----- the year's span -----
  const yearStart = `${year}-01-01`;
  const played = sessions.filter((s) => s.status === "PLAYED" && s.date <= today);
  const firstEver = played.map((s) => s.date).sort()[0];
  const start = firstEver && firstEver.slice(0, 7) + "-01" > yearStart ? firstEver.slice(0, 7) + "-01" : yearStart;
  const end = `${year}-${LAST_DAY}` < today ? `${year}-${LAST_DAY}` : today;
  const yearSessions = played.filter((s) => s.date >= start && s.date <= end);
  const startMonth = start.startsWith(String(year)) ? monthOf(start) : 0;

  const campaignById = new Map(context.campaigns.map((c) => [c.id, c]));
  const isDmOf = (uid: string, campaignId: string) =>
    campaignById.get(campaignId)?.members.some((m) => m.userId === uid && m.isDm) ?? false;
  const playedBy = (uid: string) =>
    yearSessions.filter((s) => s.attendeeIds.includes(uid) || isDmOf(uid, s.campaignId));
  /**
   * When a member effectively arrived at a campaign: the day they joined it, or
   * the first game they played there if that came earlier (a membership row can
   * be younger than the player's history, e.g. after being re-added).
   */
  const arrivedAt = (uid: string, campaignId: string, joinedDay: string) => {
    const first = played
      .filter((s) => s.campaignId === campaignId && (s.attendeeIds.includes(uid) || isDmOf(uid, campaignId)))
      .map((s) => s.date)
      .sort()[0];
    return first && first < joinedDay ? first : joinedDay;
  };
  const hoursOf = (list: StatSession[]) =>
    Math.round(list.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0) / 60);

  // ----- campaigns directory -----
  const campaigns: CampaignDirectory = Object.fromEntries(
    context.campaigns.map((c) => [c.tag, { name: c.name, color: campaignLightColor(c.colorSlot) }]),
  );
  const tagOf = (campaignId: string) => campaignById.get(campaignId)?.tag ?? "";

  /**
   * Share of a member's campaigns' games they played, since they joined each.
   *
   * @param {string} uid - The member.
   * @returns {{ games: number; of: number; pct: number }} Counts and percentage.
   */
  const attendanceOf = (uid: string) => {
    const mine = context.campaigns.filter((c) => c.members.some((m) => m.userId === uid));
    const eligible = yearSessions.filter((s) => {
      const member = mine.find((c) => c.id === s.campaignId)?.members.find((m) => m.userId === uid);
      return member !== undefined && s.date >= arrivedAt(uid, s.campaignId, member.joinedDay);
    });
    const games = playedBy(uid).length;
    return { games, of: eligible.length, pct: eligible.length ? Math.round((games / eligible.length) * 100) : 0 };
  };

  // ----- the player -----
  const mine = playedBy(userId);
  const { of, pct } = attendanceOf(userId);
  const arrival = memberships
    .flatMap((c) => c.members.filter((m) => m.userId === userId).map((m) => arrivedAt(userId, c.id, m.joinedDay)))
    .sort()[0];
  const arrivedLater = arrival > `${year}-${String(startMonth + 1).padStart(2, "0")}-31` && arrival.startsWith(String(year));
  const sinceMonth = arrivedLater ? monthOf(arrival) : null;

  const byCampaign = countBy(mine, (s) => s.campaignId);
  const camps = [...byCampaign]
    .map(([campaignId, games]) => ({
      tag: tagOf(campaignId),
      games,
      directed: isDmOf(userId, campaignId) ? games : 0,
    }))
    .sort((a, b) => b.games - a.games || a.tag.localeCompare(b.tag));
  const top = topOf(new Map(camps.map((c) => [c.tag, c.games])));

  const dmCampaigns = memberships.filter((c) => c.members.some((m) => m.userId === userId && m.isDm));
  const dmBest = dmCampaigns
    .map((c) => ({ c, list: yearSessions.filter((s) => s.campaignId === c.id) }))
    .sort((a, b) => b.list.length - a.list.length)[0];

  const dates: Record<string, number> = {};
  for (const s of mine) dates[s.date] = (dates[s.date] ?? 0) + 1;
  const joinMonth = sinceMonth ?? startMonth;
  const byMonth = countBy(
    mine.filter((s) => monthOf(s.date) >= joinMonth),
    (s) => String(monthOf(s.date)),
  );
  const record = topOf(byMonth);

  const runs = weekRunsOf(mine.map((s) => s.date));
  const longest = runs[0];
  const second = runs[1] && runs[1].weeks >= SECOND_STREAK_MIN_WEEKS ? runs[1] : null;
  const streakNote = second
    ? monthOf(second.from) === monthOf(second.to)
      ? i18n.t("cronica.streakNoteSameMonth", { count: second.weeks, month: monthName(i18n, monthOf(second.from)) })
      : i18n.t("cronica.streakNote", {
          count: second.weeks,
          from: monthName(i18n, monthOf(second.from)),
          to: monthName(i18n, monthOf(second.to)),
        })
    : null;

  // Company: everyone else at the same table (attendees and the campaign's DMs).
  const companions = (s: StatSession) => {
    const dms = campaignById.get(s.campaignId)?.members.filter((m) => m.isDm).map((m) => m.userId) ?? [];
    return [...new Set([...s.attendeeIds, ...dms])].filter((id) => id !== userId);
  };
  const shared = countBy(mine.flatMap(companions), (id) => id);
  const mateTop = topOf(shared);
  const nameOf = (id: string) => context.names.get(id) ?? "";
  const mates = mateTop.keys.map(nameOf).sort((a, b) => a.localeCompare(b, locale));
  const mateCampaign =
    mateTop.keys.length === 1
      ? topOf(countBy(mine.filter((s) => companions(s).includes(mateTop.keys[0])), (s) => s.campaignId)).keys[0]
      : undefined;
  const others = [...shared]
    .filter(([id]) => !mateTop.keys.includes(id))
    .sort((a, b) => b[1] - a[1] || nameOf(a[0]).localeCompare(nameOf(b[0]), locale))
    .slice(0, 2)
    .map(([id, count]) => ({ name: nameOf(id), count }));

  // Dice and the wildest night.
  const own = rollsOfPlayer(rolls, userId);
  const skillName = (r: StatRoll) => (locale === "en" ? r.skill.nameEn : r.skill.nameEs);
  const bestSkill = (kind: "CRITICAL" | "FUMBLE") => {
    const counts = countBy(own.filter((r) => r.kind === kind), skillName);
    return topOf(counts).keys.sort((a, b) => a.localeCompare(b, locale))[0] ?? "";
  };
  const crit = own.filter((r) => r.kind === "CRITICAL").length;
  const fum = own.length - crit;
  const dice = own.length > 0 ? { crit, fum, star: bestSkill("CRITICAL"), nem: bestSkill("FUMBLE") } : null;
  const byDay = countBy(own, (r) => r.date);
  const nightDay = [...byDay].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0];
  const nightRolls = own.filter((r) => r.date === nightDay);
  const night = nightDay
    ? {
        date: nightDay,
        holiday: context.holidays.has(nightDay),
        crit: nightRolls.filter((r) => r.kind === "CRITICAL").length,
        fum: nightRolls.filter((r) => r.kind === "FUMBLE").length,
        tag: tagOf(topOf(countBy(nightRolls, (r) => r.campaignId)).keys[0] ?? ""),
      }
    : null;

  // ----- archetypes: scored across the whole group -----
  const memberIds = [...new Set(context.campaigns.flatMap((c) => c.members.map((m) => m.userId)))];
  const archetypeInputs: ArchetypeInput[] = memberIds
    .map((uid) => ({ uid, games: playedBy(uid) }))
    .filter(({ games }) => games.length > 0)
    .map(({ uid, games }) => {
      const attendance = attendanceOf(uid);
      const playerRolls = rollsOfPlayer(rolls, uid);
      const pc = playerRolls.filter((r) => r.kind === "CRITICAL").length;
      const pf = playerRolls.length - pc;
      return {
        userId: uid,
        games: attendance.games,
        of: attendance.of,
        pct: attendance.pct,
        leadDays: leadDaysOf(uid, games, context, start, end),
        lateJoins: games.filter((s) => s.lateJoinerIds.includes(uid)).length,
        campaigns: new Set(games.map((s) => s.campaignId)).size,
        crit: pc,
        fum: pf,
        logged: rolls.filter((r) => r.createdById === uid).length,
        online: games.filter((s) => context.answers.get(answerKey(uid, s.date))?.status === "ONLINE").length,
      };
    });
  const archetypes = assignArchetypes(archetypeInputs, i18n);
  const mineArch = archetypes.get(userId) ?? null;

  const player: CronicaPlayer = {
    id: userId,
    name: nameOf(userId),
    initial: nameOf(userId).charAt(0).toLocaleUpperCase(locale),
    master: (dmBest?.list.length ?? 0) > 0,
    masterTag: dmBest ? dmBest.c.tag : null,
    masterCount: dmBest?.list.length ?? 0,
    masterHours: dmBest ? hoursOf(dmBest.list) : 0,
    games: mine.length,
    hours: hoursOf(mine),
    pct,
    of,
    sinceMonth,
    joinMonth,
    camps,
    top: top.keys,
    topN: top.n,
    dates,
    recordMonths: record.keys.map(Number).sort((a, b) => a - b),
    recordN: record.n,
    streak: longest?.weeks ?? 0,
    streakFrom: longest?.from ?? start,
    streakTo: longest?.to ?? start,
    streakNote,
    mates,
    mateN: mateTop.n,
    mateCamp: mateCampaign ? tagOf(mateCampaign) : null,
    others,
    dice,
    night,
    arch: mineArch?.kind ?? null,
    archWhy: mineArch?.why ?? null,
    alt: mineArch?.alt ?? [],
  };

  // ----- the group -----
  const topCampaign = topOf(countBy(yearSessions, (s) => s.campaignId));
  const topMonth = topOf(countBy(yearSessions, (s) => String(monthOf(s.date))));
  const topWeekday = topOf(countBy(yearSessions, (s) => String(new Date(`${s.date}T00:00:00Z`).getUTCDay())));
  const epic = [...yearSessions].sort((a, b) => (b.durationMinutes ?? 0) - (a.durationMinutes ?? 0) || a.date.localeCompare(b.date))[0];
  const activeMembers = [
    ...new Set(context.campaigns.filter((c) => !c.archivedDay).flatMap((c) => c.members.map((m) => m.userId))),
  ];
  let allFreeSaturdays = 0;
  for (let day = start; day <= end; day = shiftDay(day, 1)) {
    if (new Date(`${day}T00:00:00Z`).getUTCDay() !== 6 || activeMembers.length === 0) continue;
    const allYes = activeMembers.every((uid) => {
      const status = context.answers.get(answerKey(uid, day))?.status;
      return status === "YES" || status === "ONLINE";
    });
    if (allYes) allFreeSaturdays += 1;
  }
  const group: CronicaGroup = {
    year,
    meetings: yearSessions.length,
    topCampaign: { tag: tagOf(topCampaign.keys[0] ?? ""), count: topCampaign.n },
    topMonth: { month: Number(topMonth.keys[0] ?? 0), count: topMonth.n },
    topWeekday: {
      weekday: Number(topWeekday.keys[0] ?? 6),
      pct: yearSessions.length ? Math.round((topWeekday.n / yearSessions.length) * 100) : 0,
    },
    epicSession: { hours: epic ? Math.round((epic.durationMinutes ?? 0) / 60) : 0, date: epic?.date ?? start },
    allFreeSaturdays,
    startMonth,
  };

  return { player, group, campaigns, holidays: [...context.holidays].filter((d) => d.startsWith(String(year))).sort() };
}

/**
 * A "YYYY-MM-DD" day moved by whole days.
 *
 * @param {string} iso - The day.
 * @param {number} days - Days to add.
 * @returns {string} The new day.
 */
function shiftDay(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
}

/**
 * Average days ahead a member answered Yes / Yes (online) for the eligible days
 * of the span that they played (the "Previsor/a" metric). Answers saved after
 * the day count as 0.
 *
 * @param {string} uid - The member.
 * @param {StatSession[]} games - Their games of the year.
 * @param {StatContext} context - Answers.
 * @param {string} start - First day of the span.
 * @param {string} end - Last day of the span.
 * @returns {number} Mean lead in days, 0 without answers.
 */
function leadDaysOf(uid: string, games: StatSession[], context: StatContext, start: string, end: string): number {
  const leads: number[] = [];
  for (const day of new Set(games.map((s) => s.date))) {
    if (day < start || day > end) continue;
    const answer = context.answers.get(answerKey(uid, day));
    if (answer && (answer.status === "YES" || answer.status === "ONLINE")) {
      leads.push(Math.max(0, daysFrom(answer.answeredDay, day)));
    }
  }
  return leads.length ? leads.reduce((a, b) => a + b, 0) / leads.length : 0;
}
