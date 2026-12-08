import { z } from "zod";

import { isRegularPlayDay, isValidIsoDate } from "@/lib/date";
import { daysIn, weekdaysIn } from "@/lib/holidayRange";

// Validation error messages are i18n keys, not user-facing text: the client
// resolves them through `t(...)` so no copy is ever hardcoded here.

/**
 * Payload for creating a holiday: a single calendar date. It must be a real
 * "YYYY-MM-DD" day and must not be a Friday or weekend (those are already
 * eligible and are never stored). Past dates are allowed — a historical holiday
 * is harmless.
 */
export const holidaySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "holidays.errors.invalidDate" })
    .refine(isValidIsoDate, { error: "holidays.errors.invalidDate" })
    .refine((value) => !isRegularPlayDay(value), {
      error: "holidays.errors.regularPlayDay",
    }),
});

export type HolidayInput = z.infer<typeof holidaySchema>;

const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "holidays.errors.invalidDate" })
  .refine(isValidIsoDate, { error: "holidays.errors.invalidDate" });

/**
 * Payload for adding a range (RW-25): two real days in order, at most `MAX_RANGE_DAYS`, with at least one Monday–Thursday.
 */
export const holidayRangeSchema = z
  .object({ from: isoDay, to: isoDay })
  .superRefine(({ from, to }, context) => {
    const error =
      from > to
        ? "holidays.errors.rangeOrder"
        : daysIn(from, to).length === 0
          ? "holidays.errors.rangeTooLong"
          : weekdaysIn(from, to).length === 0
            ? "holidays.errors.noWeekday"
            : null;
    if (error) context.addIssue({ code: "custom", message: error });
  });
