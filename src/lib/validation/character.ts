import { z } from "zod";

import { ISO_MONTH_PATTERN } from "@/lib/characterDates";

// Validation error messages are i18n keys, not user-facing text: the client
// resolves them through `t(...)` so no copy is ever hardcoded here.

/** Column limits of `Character` (prisma/schema.prisma). */
export const CHARACTER_NAME_MAX_LENGTH = 60;
export const CHARACTER_CONCEPT_MAX_LENGTH = 80;
export const CHARACTER_EPITAPH_MAX_LENGTH = 120;

/**
 * Optional trimmed text with a maximum length; blank becomes `null`.
 *
 * @param {number} max - Maximum length after trimming.
 * @param {string} tooLong - i18n key when it is longer.
 * @returns {z.ZodType} The schema.
 */
function optionalText(max: number, tooLong: string) {
  return z
    .string()
    .trim()
    .max(max, { error: tooLong })
    .transform((value) => (value === "" ? null : value))
    .nullish();
}

const name = z
  .string({ error: "characters.errors.nameRequired" })
  .trim()
  .min(1, { error: "characters.errors.nameRequired" })
  .max(CHARACTER_NAME_MAX_LENGTH, { error: "characters.errors.nameTooLong" });

/**
 * The month a character has been at the table since, "YYYY-MM". Optional: left out,
 * a new character starts now and an edit leaves the date alone. Not-in-the-future and
 * not-after-the-end are rules of the service, which knows today and the end date.
 */
const startedMonth = z
  .string()
  .regex(ISO_MONTH_PATTERN, { error: "characters.errors.startedInvalid" })
  .nullish();

const concept = optionalText(CHARACTER_CONCEPT_MAX_LENGTH, "characters.errors.conceptTooLong");
const epitaph = optionalText(CHARACTER_EPITAPH_MAX_LENGTH, "characters.errors.epitaphTooLong");

/**
 * Payload to create a character for a player. With `close`, it is a change of
 * character: the player's active one is closed with that ending (and optional
 * epitaph) in the same transaction, and kept as history.
 */
export const characterCreateSchema = z.object({
  userId: z.string().trim().min(1, { error: "characters.errors.playerRequired" }),
  name,
  concept,
  startedMonth,
  /** Also give the new character the player's entries in the campaign that have none yet. */
  assignPrevious: z.boolean().optional(),
  close: z
    .object({
      status: z.enum(["RETIRED", "FALLEN"], { error: "characters.errors.endingInvalid" }),
      epitaph,
    })
    .nullish(),
});

export type CharacterCreateInput = z.infer<typeof characterCreateSchema>;

/**
 * Payload to edit a character (full replace of the editable fields). The
 * epitaph only applies to a closed character; the service rejects it on an
 * active one.
 */
export const characterUpdateSchema = z.object({
  name,
  concept,
  startedMonth,
  epitaph,
});

export type CharacterUpdateInput = z.infer<typeof characterUpdateSchema>;
