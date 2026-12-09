import { z } from "zod";

import { isValidIsoDate } from "@/lib/date";

// Validation error messages are i18n keys, not user-facing text: the client
// resolves them through `t(...)` so no copy is ever hardcoded here.

/** Maximum session length accepted, in minutes (24h). */
export const MAX_DURATION_MINUTES = 1440;

/** Matches a strict "HH:MM" 24h wall-clock time. */
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const startTimeField = z
  .string()
  .regex(TIME_PATTERN, { error: "sessions.errors.invalidTime" })
  .nullish();

const durationMinutesField = z
  .number()
  .int({ error: "sessions.errors.invalidDuration" })
  .positive({ error: "sessions.errors.invalidDuration" })
  .max(MAX_DURATION_MINUTES, { error: "sessions.errors.invalidDuration" })
  .nullish();

/** How a session is played (RW-30): the values of the `SessionMode` enum. */
const MODES = ["IN_PERSON", "ONLINE", "MIXED"] as const;

/** Longest place accepted, in characters (the column is a VarChar(120)). */
export const MAX_LOCATION_LENGTH = 120;

const modeField = z.enum(MODES, { error: "sessions.errors.invalidMode" }).nullish();

/**
 * Where the session is played: one line of free text. Surrounding spaces are cut, a blank
 * becomes `null`, and a line break is refused (it would break the calendar feed's line).
 */
const locationField = z
  .string()
  .trim()
  .max(MAX_LOCATION_LENGTH, { error: "sessions.errors.locationTooLong" })
  .regex(/^[^\r\n]*$/, { error: "sessions.errors.invalidLocation" })
  .transform((value) => (value === "" ? null : value))
  .nullish();

/**
 * Explicit attendee set for a DM override (roadmap #22) — omitted for the
 * #21 frictionless path, where the whole campaign membership attends.
 */
const attendeeIdsField = z
  .array(z.string().trim().min(1, { error: "sessions.errors.validation" }))
  .nonempty({ error: "sessions.errors.validation" })
  .optional();

/**
 * Payload for confirming a session: which campaign, which day, and an
 * optional start time + duration. A duration only makes sense together with a
 * start time (no time ⇒ an all-day session), so the pair is refined together.
 * `attendeeIds`, when present, selects a DM override (roadmap #22) instead of
 * the default whole-campaign attendance.
 */
export const confirmSessionSchema = z
  .object({
    campaignId: z.string().trim().min(1, { error: "sessions.errors.validation" }),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "sessions.errors.invalidDate" })
      .refine(isValidIsoDate, { error: "sessions.errors.invalidDate" }),
    startTime: startTimeField,
    durationMinutes: durationMinutesField,
    mode: modeField,
    location: locationField,
    attendeeIds: attendeeIdsField,
  })
  .refine((data) => data.durationMinutes == null || data.startTime != null, {
    error: "sessions.errors.durationWithoutTime",
    path: ["durationMinutes"],
  });

export type ConfirmSessionInput = z.infer<typeof confirmSessionSchema>;

/**
 * Payload for adding an attendee to a session. An omitted `userId` means a
 * self-join; a present one means a DM is adding a specific member.
 */
export const addAttendeeSchema = z.object({
  userId: z.string().trim().min(1, { error: "sessions.errors.validation" }).optional(),
});

export type AddAttendeeInput = z.infer<typeof addAttendeeSchema>;

/**
 * Payload for editing an existing session: time, duration, mode and place. A full replace
 * of every field (not a partial patch): omitting a field clears it, which is how a
 * timed session is turned back into an all-day one. Same duration-requires-time
 * refinement as `confirmSessionSchema`.
 */
export const updateSessionSchema = z
  .object({
    startTime: startTimeField.default(null),
    durationMinutes: durationMinutesField.default(null),
    mode: modeField.default(null),
    location: locationField.default(null),
  })
  .refine((data) => data.durationMinutes == null || data.startTime != null, {
    error: "sessions.errors.durationWithoutTime",
    path: ["durationMinutes"],
  });

export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;

/**
 * Optional body of `DELETE /api/sessions/[id]`: the member whose plans caused
 * the cancellation (statistics only). Absent or `null` means no one in particular.
 */
export const cancelSessionSchema = z.object({
  causeUserId: z
    .string()
    .trim()
    .min(1, { error: "sessions.errors.invalidCancelCause" })
    .nullish(),
});

export type CancelSessionInput = z.infer<typeof cancelSessionSchema>;
