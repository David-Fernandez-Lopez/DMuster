import { capitalize, campaignName, dayMonth, joinList, monthName, roman, romanYear, weekdayOf } from "./format";
import type { CampaignDirectory, Card, CronicaGroup, CronicaI18n, CronicaPlayer } from "./types";
import { illumSize, textureFor } from "./visuals";

/** Screens that are neither cover, prologue nor epilogue get a chapter number. */
const FRAME_CARDS: Card[] = ["1", "nac", "12"];

/**
 * Order of the screens for a player. No games: cover and epilogue. Fewer than
 * five: a short chronicle. Otherwise all chapters, without "Tras la pantalla"
 * for a non-DM and without the two dice chapters for someone with no rolls.
 * The prologue goes second only in DMuster's first year.
 *
 * @param {CronicaPlayer} p - The player.
 * @param {{ firstYear?: boolean }} [options] - Whether this is 2026 (prologue).
 * @returns {Card[]} The screens, in order.
 */
export function screenList(p: CronicaPlayer, { firstYear = true }: { firstYear?: boolean } = {}): Card[] {
  let list: Card[];
  if (p.games === 0) list = ["1", "12"];
  else if (p.games < 5) list = ["1", "2", "3", "7", "10", "11", "12"];
  else {
    list = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
    if (!p.master) list = list.filter((c) => c !== "4");
    if (!p.dice) list = list.filter((c) => c !== "8" && c !== "9");
  }
  if (firstYear) list.splice(1, 0, "nac");
  return list;
}

/** The rubric at the top of a page and its folio at the bottom. */
export type Rubric = { chap: string; chapName: string; pos: number; total: number; folio: string };

/**
 * Rubric and folio of a screen. Chapters renumber themselves from the list, so
 * a missing chapter never leaves a gap; the summary is the last folio ("Fin").
 *
 * @param {Card} card - The screen.
 * @param {Card[]} list - The player's screens (`screenList`).
 * @param {CronicaI18n} i18n - Translation context.
 * @param {number} [year] - The chronicle's year (cover rubric).
 * @returns {Rubric} The rubric.
 */
export function rubricFor(card: Card, list: Card[], i18n: CronicaI18n, year = 2026): Rubric {
  const { t } = i18n;
  const chapters = list.filter((c) => !FRAME_CARDS.includes(c));
  const pos = card === "resumen" ? list.length : list.indexOf(card) + 1;
  const frame: Partial<Record<Card, [string, string]>> = {
    "1": [t("cronica.rubric.cover"), t("cronica.rubric.coverName", { roman: romanYear(year) })],
    nac: [t("cronica.rubric.prologue"), t("cronica.rubric.prologueName")],
    "12": [t("cronica.rubric.epilogue"), t("cronica.rubric.epilogueName")],
    resumen: [t("cronica.rubric.summary"), t("cronica.rubric.summaryName")],
  };
  const [chap, chapName] = frame[card] ?? [
    t("cronica.rubric.chapter", { roman: roman(chapters.indexOf(card) + 1) }),
    t(`cronica.chapters.${card}`),
  ];
  return { chap, chapName, pos, total: list.length, folio: card === "resumen" ? t("cronica.rubric.end") : roman(pos) };
}

/** One campaign bar of "Tu campaña del año". */
export type CampaignBar = { tag: string; name: string; n: number; color: string; pct: number; aria: string };

/** Content of a figure screen. */
export type StatScreen = {
  hero: number | string;
  word: string;
  /** Before, bold, after. */
  phrase: [string, string, string];
  kicker: string;
  foot: string;
  bars: CampaignBar[];
  rows: { k: string; v: string }[];
  /** Busy screen: smaller illuminated number. */
  small: boolean;
  illum: ReturnType<typeof illumSize>;
  texture: ReturnType<typeof textureFor>;
  aria: string;
};

/** How many campaign bars the games screen draws; more would not fit the card. */
export const MAX_CAMPAIGN_BARS = 6;

/**
 * Content of a figure screen (`2`, `3`, `6`, `7`, `9`, `11`, `12`): the big
 * number, its word, the phrase with its bold middle, and the kicker, note,
 * bars or rows. Chooses the wording here (few games, arrival mid-year, ties).
 *
 * @param {Card} card - The screen.
 * @param {CronicaPlayer} p - The player.
 * @param {{ group: CronicaGroup; campaigns: CampaignDirectory; i18n: CronicaI18n; variantKey?: string }} ctx
 *   Group figures, campaign names and colours, translation, and the texture seed (the player's id).
 * @returns {StatScreen} The screen's content.
 */
export function statScreen(
  card: Card,
  p: CronicaPlayer,
  ctx: { group: CronicaGroup; campaigns: CampaignDirectory; i18n: CronicaI18n; variantKey?: string },
): StatScreen {
  const { group, campaigns, i18n } = ctx;
  const { t } = i18n;
  const name = (tag: string) => campaignName(campaigns, tag);
  let hero: number | string = "";
  let word = "";
  let pa = "";
  let pb = "";
  let pc = "";
  let kicker = "";
  let foot = "";
  let bars: CampaignBar[] = [];
  let rows: { k: string; v: string }[] = [];

  if (card === "2") {
    hero = p.games;
    if (p.games < 5) {
      word = t("cronica.stat.games.word", { count: p.games });
      pa = t("cronica.stat.games.fewPa");
      pb = t("cronica.stat.games.fewPb");
      pc = t("cronica.stat.games.fewPc");
      foot = t("cronica.stat.games.fewFoot", { hours: p.hours, name: name(p.camps[0].tag), tag: p.camps[0].tag });
    } else {
      word = t("cronica.stat.games.times", { count: p.games });
      pa = t("cronica.stat.games.pa");
      pb = t("cronica.stat.games.pb", { hours: p.hours });
      pc = t(p.sinceMonth !== null ? "cronica.stat.games.pcSince" : "cronica.stat.games.pc", { pct: p.pct });
      if (p.sinceMonth !== null) kicker = t("cronica.stat.games.kickerSince", { month: monthName(i18n, p.sinceMonth) });
    }
  }
  if (card === "3") {
    const tie = p.top.length > 1;
    hero = p.topN;
    word = tie ? t("cronica.stat.campaign.wordTie") : t("cronica.stat.campaign.word", { count: p.topN });
    if (tie) {
      pa = t("cronica.stat.campaign.tiePa");
      pb = joinList(i18n, p.top.map(name));
      pc = t("cronica.stat.campaign.tiePc");
    } else {
      pa = t("cronica.stat.campaign.pa");
      pb = name(p.top[0]);
      pc = t("cronica.stat.campaign.pc");
    }
    const maxN = Math.max(...p.camps.map((c) => c.games));
    // Six bars fit the card; the rest are counted in the foot instead of being cut off (the group has nine campaigns).
    bars = p.camps.slice(0, MAX_CAMPAIGN_BARS).map((c) => ({
      tag: c.tag,
      name: name(c.tag),
      n: c.games,
      color: campaigns[c.tag]?.color ?? "",
      pct: (c.games / maxN) * 100,
      aria: t("cronica.stat.campaign.barAria", { name: name(c.tag), tag: c.tag, count: c.games }),
    }));
    if (p.camps.length > MAX_CAMPAIGN_BARS) {
      foot = t("cronica.stat.campaign.more", { count: p.camps.length - MAX_CAMPAIGN_BARS });
    }
  }
  if (card === "6") {
    hero = p.streak;
    word = t("cronica.stat.streak.word", { count: p.streak });
    pa = t("cronica.stat.streak.pa");
    pb = t("cronica.stat.streak.range", { from: dayMonth(i18n, p.streakFrom), to: dayMonth(i18n, p.streakTo) });
    pc = t("cronica.stat.streak.pc");
    foot = p.streakNote ?? "";
  }
  if (card === "7") {
    hero = p.mateN;
    word = t("cronica.stat.company.word", { count: p.mateN });
    pa = t("cronica.stat.company.pa");
    if (p.mates.length > 1) {
      // Two names in full; with more, "A, B y N más" (handoff README, «Empates»).
      pb =
        p.mates.length > 2
          ? joinList(i18n, [...p.mates.slice(0, 2), t("cronica.stat.company.more", { count: p.mates.length - 2 })])
          : joinList(i18n, p.mates);
      pc = t("cronica.stat.company.pcTie");
    } else {
      pb = p.mates[0];
      pc = t("cronica.stat.company.pc", { name: name(p.mateCamp ?? "") });
    }
    if (p.others.length > 0) {
      foot = t("cronica.stat.company.foot", {
        list: joinList(i18n, p.others.map((o) => t("cronica.stat.company.other", { name: o.name, count: o.count }))),
      });
    }
  }
  if (card === "9" && p.night) {
    const night = p.night;
    const [, month, day] = night.date.split("-").map(Number);
    hero = String(day);
    word = t("cronica.stat.night.word", { month: monthName(i18n, month - 1) });
    kicker = capitalize(
      t(night.holiday ? "cronica.stat.night.kickerHoliday" : "cronica.stat.night.kicker", {
        weekday: t(`cronica.weekday.d${weekdayOf(night.date)}`),
      }),
    );
    pa = t("cronica.stat.night.pa");
    pb = t("cronica.stat.night.pb", { crit: night.crit, fum: night.fum });
    pc = t("cronica.stat.night.pc", { name: name(night.tag) });
  }
  if (card === "11") {
    hero = group.meetings;
    word = t("cronica.stat.group.word", { count: group.meetings });
    pa = t("cronica.stat.group.pa");
    pb = t("cronica.stat.group.pb");
    pc = t("cronica.stat.group.pc", { year: group.year });
    rows = [
      {
        k: t("cronica.stat.group.topCampaign"),
        v: t("cronica.stat.group.countValue", { label: name(group.topCampaign.tag), count: group.topCampaign.count }),
      },
      {
        k: t("cronica.stat.group.topMonth"),
        v: t("cronica.stat.group.countValue", {
          label: capitalize(monthName(i18n, group.topMonth.month)),
          count: group.topMonth.count,
        }),
      },
      {
        k: t("cronica.stat.group.topWeekday"),
        v: capitalize(
          t("cronica.stat.group.weekdayValue", {
            weekday: t(`cronica.weekday.d${group.topWeekday.weekday}`),
            pct: group.topWeekday.pct,
          }),
        ),
      },
      {
        k: t("cronica.stat.group.epicSession"),
        v: t("cronica.stat.group.epicValue", {
          hours: group.epicSession.hours,
          date: dayMonth(i18n, group.epicSession.date),
        }),
      },
    ];
  }
  if (card === "12") {
    hero = group.allFreeSaturdays;
    word = t("cronica.stat.saturdays.word", { count: group.allFreeSaturdays });
    pa = t("cronica.stat.saturdays.pa");
    pb = t("cronica.stat.saturdays.pb");
    pc = t("cronica.stat.saturdays.pc", { next: group.year + 1 });
  }

  const small = bars.length > 0 || rows.length > 0 || (!!kicker && !!foot);
  return {
    hero,
    word,
    phrase: [pa, pb, pc],
    kicker,
    foot,
    bars,
    rows,
    small,
    illum: illumSize(hero, small),
    texture: textureFor(card, ctx.variantKey ?? p.id),
    aria: t("cronica.stat.ariaHero", { hero, word }),
  };
}

/**
 * The cover's line under the name: a gentle one for no games, another for
 * someone who arrived this year, the default for the rest.
 *
 * @param {CronicaPlayer} p - The player.
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {string} The line.
 */
export function coverLine(p: CronicaPlayer, i18n: CronicaI18n): string {
  if (p.games === 0) return i18n.t("cronica.cover.zero");
  if (p.sinceMonth !== null) return i18n.t("cronica.cover.since", { month: monthName(i18n, p.sinceMonth) });
  return i18n.t("cronica.cover.default");
}

/** Content of "Tras la pantalla" (DMs only). */
export type MasterScreen = { count: number; word: string; phrase: [string, string, string]; aria: string; art: string };

/**
 * "Tras la pantalla": how many games the player ran this year and in which
 * campaign, with the hours spent "weaving stories for others to live". Shown
 * only to DMs (`screenList` drops it otherwise).
 *
 * @param {CronicaPlayer} p - The player (a DM).
 * @param {CampaignDirectory} campaigns - Campaign names by tag.
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {MasterScreen} The screen.
 */
export function masterScreen(p: CronicaPlayer, campaigns: CampaignDirectory, i18n: CronicaI18n): MasterScreen {
  const { t } = i18n;
  return {
    count: p.masterCount,
    word: t("cronica.master.word"),
    phrase: [
      t("cronica.master.pa"),
      campaignName(campaigns, p.masterTag ?? ""),
      t("cronica.master.pc", { hours: p.masterHours }),
    ],
    aria: t("cronica.master.aria", { count: p.masterCount }),
    art: t("cronica.master.art"),
  };
}

/**
 * The year map's note for someone who arrived mid-year: the months of the
 * group's year before they joined ("Ene – may · aún no habías llegado").
 * Nothing for a founder, even when the group's year starts after January.
 *
 * @param {CronicaPlayer} p - The player.
 * @param {CronicaGroup} group - The group's year (its first month).
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {string | null} The note, or null without a mid-year arrival.
 */
export function preJoinLabel(p: CronicaPlayer, group: CronicaGroup, i18n: CronicaI18n): string | null {
  if (p.sinceMonth === null || p.joinMonth <= group.startMonth) return null;
  const { t } = i18n;
  return t("cronica.heatMap.preJoin", {
    from: t(`cronica.monthShort.m${group.startMonth}`),
    to: t(`cronica.monthShortInline.m${p.joinMonth - 1}`),
  });
}
