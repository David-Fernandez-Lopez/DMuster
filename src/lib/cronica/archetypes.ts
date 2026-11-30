import { ARCHETYPES, type ArchetypeKey, type CronicaI18n } from "./types";

/** What each player with games did this year, the raw material of the archetypes (P2). */
export type ArchetypeInput = {
  userId: string;
  games: number;
  /** Games of their campaigns since they joined (denominator of `pct`). */
  of: number;
  pct: number;
  /** Mean days ahead they answered Yes / Yes (online) for the days they played. */
  leadDays: number;
  /** Games they joined late (two days or less before, after the confirmation). */
  lateJoins: number;
  /** Distinct campaigns they played. */
  campaigns: number;
  crit: number;
  fum: number;
  /** Rolls they typed in, their own or anyone's. */
  logged: number;
  /** Games they played with "Sí (Online)" as their answer that day. */
  online: number;
};

/** The archetype given to a player, why, and their two secondary ones. */
export type ArchetypeResult = { kind: ArchetypeKey; why: string; alt: ArchetypeKey[] };

/** "Bendecido/a" needs at least this many rolls to mean anything. */
export const BLESSED_MIN_ROLLS = 10;

/**
 * The raw value of each archetype's metric for a player (P2):
 * Fiel = attendance %, Previsor = mean days ahead, Comodín = late joins,
 * Trotamundos = campaigns played, Bendecido = criticals per fumble (with a
 * minimum of rolls), Cronista = rolls logged, Conectado = games played online.
 *
 * @param {ArchetypeInput} p - The player's year.
 * @returns {Record<ArchetypeKey, number>} One value per archetype.
 */
export function archetypeMetrics(p: ArchetypeInput): Record<ArchetypeKey, number> {
  const rolls = p.crit + p.fum;
  return {
    fiel: p.pct,
    previsor: p.leadDays,
    comodin: p.lateJoins,
    trotamundos: p.campaigns,
    bendecido: rolls >= BLESSED_MIN_ROLLS ? (p.fum ? p.crit / p.fum : p.crit) : 0,
    cronista: p.logged,
    conectado: p.online,
  };
}

/**
 * Gives every player with games an archetype (P2). Each metric is divided by
 * the group's highest value (0–1), so archetypes compete on equal terms; the
 * highest score wins. Players are assigned from the strongest score down, and a
 * tie goes to the archetype least repeated so far in the group (then to the
 * prototype's order). The two next scores above zero are the secondary ones.
 * The "why" is written from the template of the winning archetype.
 *
 * @param {ArchetypeInput[]} players - Every player with games this year.
 * @param {CronicaI18n} i18n - Translation context (the "why" sentences).
 * @returns {Map<string, ArchetypeResult>} The result per user id.
 */
export function assignArchetypes(players: ArchetypeInput[], i18n: CronicaI18n): Map<string, ArchetypeResult> {
  const metrics = new Map(players.map((p) => [p.userId, archetypeMetrics(p)]));
  const max = Object.fromEntries(
    ARCHETYPES.map((key) => [key, Math.max(0, ...players.map((p) => metrics.get(p.userId)![key]))]),
  ) as Record<ArchetypeKey, number>;
  const scores = new Map(
    players.map((p) => [
      p.userId,
      ARCHETYPES.map((key) => ({ key, score: max[key] > 0 ? metrics.get(p.userId)![key] / max[key] : 0 })),
    ]),
  );

  const used = new Map<ArchetypeKey, number>();
  const order = [...players].sort(
    (a, b) =>
      Math.max(...scores.get(b.userId)!.map((s) => s.score)) - Math.max(...scores.get(a.userId)!.map((s) => s.score)) ||
      a.userId.localeCompare(b.userId),
  );
  const results = new Map<string, ArchetypeResult>();
  const EPSILON = 1e-9;

  for (const p of order) {
    const list = scores.get(p.userId)!;
    const best = Math.max(...list.map((s) => s.score));
    if (best <= 0) continue;
    const tied = list.filter((s) => best - s.score < EPSILON);
    const kind = [...tied].sort(
      (a, b) => (used.get(a.key) ?? 0) - (used.get(b.key) ?? 0) || ARCHETYPES.indexOf(a.key) - ARCHETYPES.indexOf(b.key),
    )[0].key;
    used.set(kind, (used.get(kind) ?? 0) + 1);
    const alt = list
      .filter((s) => s.key !== kind && s.score > 0)
      .sort((a, b) => b.score - a.score || ARCHETYPES.indexOf(a.key) - ARCHETYPES.indexOf(b.key))
      .slice(0, 2)
      .map((s) => s.key);
    results.set(p.userId, { kind, why: archetypeWhy(kind, p, i18n), alt });
  }
  return results;
}

/**
 * The "why" of an archetype, from its template and the player's figures.
 *
 * @param {ArchetypeKey} kind - The archetype.
 * @param {ArchetypeInput} p - The player's year.
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {string} The sentence.
 */
export function archetypeWhy(kind: ArchetypeKey, p: ArchetypeInput, i18n: CronicaI18n): string {
  const { t, locale } = i18n;
  switch (kind) {
    case "fiel":
      return t("cronica.archWhy.fiel", { games: p.games, of: p.of });
    case "previsor":
      return t("cronica.archWhy.previsor", { count: Math.round(p.leadDays) });
    case "comodin":
      return t("cronica.archWhy.comodin", { count: p.lateJoins });
    case "trotamundos":
      return t("cronica.archWhy.trotamundos", { count: p.campaigns });
    case "bendecido": {
      const ratio = p.fum ? p.crit / p.fum : p.crit;
      return t("cronica.archWhy.bendecido", {
        ratio: new Intl.NumberFormat(locale, { maximumFractionDigits: 1, useGrouping: false }).format(ratio),
      });
    }
    case "cronista":
      return t("cronica.archWhy.cronista", { count: p.logged });
    case "conectado":
      return t("cronica.archWhy.conectado", { count: p.online });
  }
}
