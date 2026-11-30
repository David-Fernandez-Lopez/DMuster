import type { TFunction } from "i18next";

/** The seven archetypes of "Tu título del año", in the prototype's order. */
export const ARCHETYPES = ["fiel", "previsor", "comodin", "trotamundos", "bendecido", "cronista", "conectado"] as const;
export type ArchetypeKey = (typeof ARCHETYPES)[number];

/**
 * A screen of the chronicle: cover `1`, prologue `nac` (only the year DMuster
 * was born), chapters `2`–`11`, epilogue `12`, and `resumen` (only in the image).
 */
export type Card = "1" | "nac" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12" | "resumen";

/** Grammatical gender used for the archetype title ("La Fiel" / "El Fiel"). */
export type Gender = "f" | "m";

/** Name and light-tone colour of each campaign, by its two-letter tag. */
export type CampaignDirectory = Record<string, { name: string; color: string }>;

/** What the text functions need: the translation function and the locale (number and list formats). */
export type CronicaI18n = { t: TFunction; locale: string };

/**
 * One player's year, as the backend (CR-03) builds it. Everything is raw data
 * (numbers, ISO dates, month indices 0–11); the module turns it into text.
 * Only what has no rule in the spec arrives as finished text: `archWhy` (P2),
 * `streakNote` and the skill names in `dice` (already in the viewer's language).
 */
export type CronicaPlayer = {
  /** Stable id: seeds the textures, so the viewer and the exported image match. */
  id: string;
  name: string;
  initial: string;
  gender: Gender;
  /** Ran a campaign this year (shows "Tras la pantalla"). */
  master: boolean;
  masterTag: string | null;
  masterCount: number;
  masterHours: number;
  games: number;
  hours: number;
  /** Share of their campaigns' games they played, 0–100. */
  pct: number;
  /** Games of their campaigns since they joined (the denominator of `pct`). */
  of: number;
  /** Month they joined (0–11) when it was this year, else null. */
  sinceMonth: number | null;
  /** First month the year map shows (0 unless they joined later). */
  joinMonth: number;
  /** Campaigns played, most played first. */
  camps: { tag: string; games: number; directed: number }[];
  /** Most played campaign(s): several on a tie. */
  top: string[];
  topN: number;
  /** Games per day, "YYYY-MM-DD" → count. */
  dates: Record<string, number>;
  /** Record month(s), 0–11: several on a tie. */
  recordMonths: number[];
  recordN: number;
  streak: number;
  /** First and last day of the longest streak, "YYYY-MM-DD". */
  streakFrom: string;
  streakTo: string;
  /** Note about a second streak, already written (no rule in the spec yet), or null. */
  streakNote: string | null;
  /** Who they shared the table with most: several on a tie. */
  mates: string[];
  mateN: number;
  /** Where they shared it most (single mate only). */
  mateCamp: string | null;
  others: { name: string; count: number }[];
  /** Their own rolls; `star`/`nem` are skill names in the viewer's language. Null without rolls. */
  dice: { crit: number; fum: number; star: string; nem: string } | null;
  /** The day with most criticals + fumbles. */
  night: { date: string; holiday: boolean; crit: number; fum: number; tag: string } | null;
  arch: ArchetypeKey | null;
  /** Why the archetype, already written (P2). */
  archWhy: string | null;
  alt: ArchetypeKey[];
};

/** The group's figures for "La mesa entera" and the epilogue. */
export type CronicaGroup = {
  year: number;
  meetings: number;
  topCampaign: { tag: string; count: number };
  topMonth: { month: number; count: number };
  /** Weekday 0 (Sunday)–6 and its share of the year's games. */
  topWeekday: { weekday: number; pct: number };
  epicSession: { hours: number; date: string };
  allFreeSaturdays: number;
};
