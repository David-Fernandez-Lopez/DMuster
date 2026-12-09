import { z } from "zod";

import { isRegularPlayDay, isValidIsoDate } from "@/lib/date";
import { daysIn, daysToStore } from "@/lib/holidayRange";

// Validation error messages are i18n keys, not user-facing text: the client
// resolves them through `t(...)` so no copy is ever hardcoded here.

/** Longest holiday name, in characters (the column is a VarChar(60)). */
export const MAX_HOLIDAY_NAME_LENGTH = 60;

/** The name of a holiday: one line, trimmed, a blank one meaning none (RW-31). */
const nameField = z
  .string()
  .trim()
  .max(MAX_HOLIDAY_NAME_LENGTH, { error: "holidays.errors.nameTooLong" })
  .regex(/^[^\r\n]*$/, { error: "holidays.errors.invalidName" })
  .transform((value) => (value === "" ? null : value))
  .nullish();

const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "holidays.errors.invalidDate" })
  .refine(isValidIsoDate, { error: "holidays.errors.invalidDate" });

/**
 * Payload for creating a holiday: a single calendar date and, optionally, its name. It must be a real "YYYY-MM-DD" day. A
 * Friday to Sunday is already playable, so it is only accepted with a name (it names the day, nothing else changes). Past
 * dates are allowed: a historical holiday is harmless.
 */
export const holidaySchema = z
  .object({ date: isoDay, name: nameField })
  .superRefine(({ date, name }, context) => {
    if (isValidIsoDate(date) && isRegularPlayDay(date) && !name) {
      context.addIssue({ code: "custom", path: ["date"], message: "holidays.errors.regularPlayDay" });
    }
  });

export type HolidayInput = z.infer<typeof holidaySchema>;

/**
 * Payload for adding a range (RW-25, RW-31): two real days in order, at most `MAX_RANGE_DAYS`, with at least one day to store
 * (without a name, at least one Monday to Thursday) and an optional name.
 */
export const holidayRangeSchema = z
  .object({ from: isoDay, to: isoDay, name: nameField })
  .superRefine(({ from, to, name }, context) => {
    const error =
      from > to
        ? "holidays.errors.rangeOrder"
        : daysIn(from, to).length === 0
          ? "holidays.errors.rangeTooLong"
          : daysToStore(from, to, Boolean(name)).length === 0
            ? "holidays.errors.noWeekday"
            : null;
    if (error) context.addIssue({ code: "custom", message: error });
  });
