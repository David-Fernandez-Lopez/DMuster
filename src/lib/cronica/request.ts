import type { Card, CronicaI18n } from "./types";
import { buildYear } from "./cronicaService";
import { screenList } from "./screens";
import type { CronicaYear } from "./year";

/** The year the chronicle routes serve. */
export const CRONICA_YEAR = 2026;

/**
 * Loads the handoff's sample players for `?demo=<variant>` (development only),
 * so the prototype's Lucía can be walked and exported and compared with the
 * captures. The fixtures stay out of the production code path.
 *
 * @param {string} variant - Sample player key.
 * @returns {Promise<CronicaYear | null>} The sample chronicle, or null.
 */
async function demoYear(variant: string): Promise<CronicaYear | null> {
  const { SAMPLE_CAMPAIGNS, SAMPLE_GROUP, SAMPLE_HOLIDAYS, SAMPLE_PLAYERS } = await import(
    "./__fixtures__/samplePlayers"
  );
  const player = SAMPLE_PLAYERS[variant];
  return player ? { player, group: SAMPLE_GROUP, campaigns: SAMPLE_CAMPAIGNS, holidays: SAMPLE_HOLIDAYS } : null;
}

/**
 * The `?demo=` variant a request may use: honoured outside production only.
 *
 * @param {string | null | undefined} demo - The raw parameter.
 * @returns {string | null} The variant, or null.
 */
export function demoVariant(demo: string | null | undefined): string | null {
  return demo && process.env.NODE_ENV !== "production" ? demo : null;
}

/**
 * The chronicle a request shows: a sample player for `?demo=` outside
 * production, otherwise the signed-in user's own year.
 *
 * @param {string} userId - The signed-in user.
 * @param {string | null} demo - Variant from `demoVariant`.
 * @param {CronicaI18n & { locale: "es" | "en" }} i18n - Translation context.
 * @returns {Promise<CronicaYear | null>} The chronicle, or null if there is none.
 */
export async function loadCronicaForRequest(
  userId: string,
  demo: string | null,
  i18n: CronicaI18n & { locale: "es" | "en" },
): Promise<CronicaYear | null> {
  return demo ? demoYear(demo) : buildYear(userId, CRONICA_YEAR, i18n);
}

/**
 * Who a chronicle's memory and images belong to: the user, or the sample.
 *
 * @param {string} userId - The signed-in user.
 * @param {string | null} demo - Variant from `demoVariant`.
 * @returns {string} The owner key.
 */
export function cronicaOwner(userId: string, demo: string | null): string {
  return demo ? `demo-${demo}` : userId;
}

/**
 * The player's screens for the viewer and the images, and whether the summary
 * image exists.
 *
 * @param {CronicaYear} year - The chronicle.
 * @returns {{ cards: Card[]; hasSummary: boolean }}
 */
export function cronicaCards(year: CronicaYear): { cards: Card[]; hasSummary: boolean } {
  return { cards: screenList(year.player), hasSummary: year.player.games > 0 };
}
