import { CAMPAIGN_TAG_LENGTH } from "@/lib/validation/campaign";

/** Words that say nothing about a campaign, in both languages: skipped when taking initials. */
const SMALL_WORDS = new Set(["A", "AL", "AN", "AND", "DE", "DEL", "E", "EL", "EN", "IN", "LA", "LAS", "LOS", "O", "OF", "ON", "THE", "TO", "UN", "UNA", "Y"]);

/**
 * A two-character tag for a campaign's name (RW-19): the initials of its first two meaningful words ("Tierras Vacías" →
 * "TV"), or the first two characters of a single one ("Verkko" → "VE"), without accents. When another campaign already has
 * that tag, the second character moves along the rest of the name; if every one is taken, the first choice stands (tags may
 * repeat, it is only a suggestion).
 *
 * @param {string} name - The campaign's name.
 * @param {string[]} used - Tags of the other campaigns.
 * @returns {string} The tag, or `""` while the name has fewer than two letters or digits.
 */
export function suggestTag(name: string, used: string[]): string {
  const words = name.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  const meaningful = words.filter((word) => !SMALL_WORDS.has(word));
  const picked = meaningful.length > 0 ? meaningful : words;
  const letters = picked.join("");
  if (letters.length < CAMPAIGN_TAG_LENGTH) {
    return "";
  }

  const first = picked.length > 1 ? picked[0][0] + picked[1][0] : letters.slice(0, CAMPAIGN_TAG_LENGTH);
  const candidates = [first, ...letters.slice(1).split("").map((letter) => letters[0] + letter)];
  const taken = new Set(used.map((tag) => tag.toUpperCase()));
  return candidates.find((tag) => !taken.has(tag)) ?? first;
}
