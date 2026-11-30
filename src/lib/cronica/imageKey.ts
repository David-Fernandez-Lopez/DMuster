import { createHash } from "node:crypto";

import type { Card } from "./types";

/**
 * Bumped whenever the exported image's look changes without its data
 * changing, so cached images from before are not served again. (The cache
 * also lives in the container's temp dir, which a deploy starts afresh.)
 */
export const IMAGE_VERSION = 1;

/**
 * The screen an image request asks for: `?p=N` (1-based position in the
 * viewer) or `?p=resumen`, the summary, which exists only as an image and only
 * for someone with games. Anything else is not a screen of this chronicle.
 *
 * @param {string | null | undefined} p - The raw parameter.
 * @param {Card[]} cards - The player's screens (`screenList`).
 * @param {boolean} hasSummary - Whether the player has a summary (games > 0).
 * @returns {{ card: Card; pos: number } | null} The screen and its position, or null.
 */
export function imageScreen(
  p: string | null | undefined,
  cards: Card[],
  hasSummary: boolean,
): { card: Card; pos: number } | null {
  if (p === "resumen") return hasSummary ? { card: "resumen", pos: cards.length } : null;
  if (!p || !/^\d{1,2}$/.test(p)) return null;
  const pos = Number(p);
  return pos >= 1 && pos <= cards.length ? { card: cards[pos - 1], pos } : null;
}

/**
 * Hash of everything an image depends on: the chronicle's data (which changes
 * as games are played up to 31-12), the screen, the language and the image
 * version. Same inputs, same picture.
 *
 * @param {unknown} data - The chronicle (`CronicaYear`).
 * @param {Card} card - The screen.
 * @param {string} locale - The language it is written in.
 * @returns {string} A 16-character hex hash.
 */
export function imageHash(data: unknown, card: Card, locale: string): string {
  return createHash("sha256")
    .update(JSON.stringify({ v: IMAGE_VERSION, card, locale, data }))
    .digest("hex")
    .slice(0, 16);
}

/**
 * Name of the cached file of an image. The prefix (owner, screen, language)
 * groups the versions of one image, so older ones can be pruned.
 *
 * @param {string} owner - The user id, or `demo-<variant>`.
 * @param {Card} card - The screen.
 * @param {string} locale - The language.
 * @param {string} hash - From `imageHash`.
 * @returns {{ prefix: string; name: string }} The group prefix and the file name.
 */
export function imageFileName(owner: string, card: Card, locale: string, hash: string): { prefix: string; name: string } {
  const prefix = `${owner.replace(/[^A-Za-z0-9_-]/g, "_")}.${card}.${locale}.`;
  return { prefix, name: `${prefix}${hash}.png` };
}

/**
 * Older versions of an image in the cache directory: same prefix, another hash.
 *
 * @param {string[]} files - The directory's file names.
 * @param {string} prefix - The image's group prefix.
 * @param {string} current - The file just written.
 * @returns {string[]} The names to delete.
 */
export function staleImages(files: string[], prefix: string, current: string): string[] {
  return files.filter((f) => f.startsWith(prefix) && f.endsWith(".png") && f !== current);
}
