import { statScreen, type StatScreen } from "./screens";
import type { ArchetypeKey, CampaignDirectory, CronicaGroup, CronicaI18n, CronicaPlayer } from "./types";
import { archSize, textureFor } from "./visuals";
import { archetypeTitle, summarySheet, type SummaryCell } from "./yearSheets";

/**
 * "Los dados" phrase and accessible names: "Tu estrella, **Atletismo**. Tu
 * némesis, Sigilo, con cariño." and "23 críticos" / "11 pifias".
 *
 * @param {CronicaPlayer} p - A player with rolls (`dice` not null).
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {{ phrase: [string, string, string]; critAria: string; fumAria: string; critLabel: string; fumLabel: string }}
 */
export function diceLines(p: CronicaPlayer, i18n: CronicaI18n) {
  const { t } = i18n;
  const dice = p.dice!;
  return {
    phrase: [t("cronica.dice.starBefore"), dice.star, t("cronica.dice.starAfter", { nem: dice.nem })] as [string, string, string],
    critAria: t("cronica.dice.ariaCrit", { count: dice.crit }),
    fumAria: t("cronica.dice.ariaFum", { count: dice.fum }),
    critLabel: t("cronica.dice.labelCrit"),
    fumLabel: t("cronica.dice.labelFum"),
  };
}

/** "Tu título del año": the archetype and the two secondary ones. */
export type ArchetypeScreen = {
  kind: ArchetypeKey;
  title: string;
  /** Font size of the title (`archSize`). */
  size: number;
  emblemLabel: string;
  byMerit: string;
  why: string;
  alsoABit: string;
  alt: { kind: ArchetypeKey; title: string; emblemLabel: string }[];
};

/**
 * "Tu título del año" (`10`): the archetype in the player's gender, sized by
 * its length, "por méritos propios", why (already written, P2) and the
 * secondary archetypes. Null without an archetype.
 *
 * @param {CronicaPlayer} p - The player.
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {ArchetypeScreen | null} The screen.
 */
export function archetypeScreen(p: CronicaPlayer, i18n: CronicaI18n): ArchetypeScreen | null {
  if (!p.arch) return null;
  const { t } = i18n;
  const title = archetypeTitle(p.arch, p.gender, i18n);
  return {
    kind: p.arch,
    title,
    size: archSize(title),
    emblemLabel: t(`cronica.emblem.${p.arch}`),
    byMerit: t("cronica.archetypeScreen.byMerit"),
    why: p.archWhy ?? "",
    alsoABit: t("cronica.archetypeScreen.alsoABit"),
    alt: p.alt.map((kind) => ({
      kind,
      title: archetypeTitle(kind, p.gender, i18n),
      emblemLabel: t(`cronica.emblem.${kind}`),
    })),
  };
}

/** The epilogue: the group's free Saturdays, or the gentle page for no games. */
export type EpilogueScreen =
  | { zero: false; stat: StatScreen }
  | { zero: true; word: string; phrase: string };

/**
 * Epilogue (`12`). With games, "9 sábados en que podíais todos"; with none,
 * the player's initial, "Te esperamos en 2027" and a kind line.
 *
 * @param {CronicaPlayer} p - The player.
 * @param {CronicaGroup} group - Group figures.
 * @param {CampaignDirectory} campaigns - Campaign names and colours.
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {EpilogueScreen} The screen.
 */
export function epilogueScreen(
  p: CronicaPlayer,
  group: CronicaGroup,
  campaigns: CampaignDirectory,
  i18n: CronicaI18n,
): EpilogueScreen {
  if (p.games === 0) {
    return {
      zero: true,
      word: i18n.t("cronica.epilogue.zeroWord", { year: group.year + 1 }),
      phrase: i18n.t("cronica.epilogue.zeroPhrase"),
    };
  }
  return { zero: false, stat: statScreen("12", p, { group, campaigns, i18n }) };
}

/** A summary square with what it needs to be drawn. */
export type SummaryDrawCell = SummaryCell & {
  /** Texture turn of an illuminated square, in degrees. */
  rot: number;
  /** 40 px, or 34 with three digits or more. */
  fontSize: number;
};

/**
 * The summary's six squares (`summarySheet`), each with its texture turn
 * (`(textureFor('resumen', id).rot + i·67) % 360`, as the prototype) and figure size.
 *
 * @param {CronicaPlayer} p - The player (with games).
 * @param {CronicaI18n} i18n - Translation context.
 * @returns {SummaryDrawCell[]} The squares.
 */
export function summaryCells(p: CronicaPlayer, i18n: CronicaI18n): SummaryDrawCell[] {
  const base = textureFor("resumen", p.id).rot;
  return summarySheet(p, i18n).map((cell, i) => ({
    ...cell,
    rot: (base + i * 67) % 360,
    fontSize: String(cell.value).length > 2 ? 34 : 40,
  }));
}
