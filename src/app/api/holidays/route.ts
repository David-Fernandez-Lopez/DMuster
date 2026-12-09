import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { isDmOfAnyCampaign } from "@/lib/authz";
import { addHoliday, addHolidayRange, listHolidays } from "@/lib/holidayService";
import { firstFieldErrors } from "@/lib/validation/auth";
import { holidayRangeSchema, holidaySchema } from "@/lib/validation/holiday";

/**
 * GET /api/holidays — lists every holiday (id + calendar day), oldest first.
 * Any authenticated user may read them (the calendar in #15 consumes this too);
 * 401 otherwise. The proxy excludes `/api`, so this handler guards itself.
 *
 * @returns {Promise<NextResponse>} 200 with the list, 401, or 500.
 */
export async function GET(): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json(
      { error: "holidays.errors.unauthorized" },
      { status: 401 },
    );
  }

  try {
    const holidays = await listHolidays();
    return NextResponse.json({ data: holidays });
  } catch (error) {
    console.error("[HOLIDAYS/LIST] Failed to list holidays:", error);
    return NextResponse.json(
      { error: "holidays.errors.unknown" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/holidays — adds an extra weekday holiday. Restricted to a user who
 * is DM of at least one campaign (no global admin role — CLAUDE.md §4).
 * Authorization runs before body validation: 401 → 403 (not DM-of-any) → 400.
 * A Friday, weekend or malformed date fails validation; a duplicate date is
 * 400. The validation error collapses to the specific field key so the
 * single-field form shows `invalidDate` / `regularPlayDay` directly.
 * A `{ from, to }` body adds a range instead. An optional `name` names the day or range; a named one is
 * the only way to store a Friday to Sunday, and a named range stores every day (RW-31).
 *
 * @param {Request} request - The incoming request with the JSON body.
 * @returns {Promise<NextResponse>} 201, 400, 401, 403, or 500.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json(
      { error: "holidays.errors.unauthorized" },
      { status: 401 },
    );
  }

  if (!(await isDmOfAnyCampaign(session.user.id))) {
    return NextResponse.json(
      { error: "holidays.errors.forbidden" },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);

  if (body && typeof body === "object" && "from" in body) {
    const range = holidayRangeSchema.safeParse(body);
    if (!range.success) {
      return NextResponse.json({ error: range.error.issues[0].message }, { status: 400 });
    }
    const added = await addHolidayRange(range.data.from, range.data.to, session.user.id, range.data.name ?? null);
    if (!added.ok) {
      const status = added.error === "holidays.errors.duplicate" ? 400 : 500;
      return NextResponse.json({ error: added.error }, { status });
    }
    return NextResponse.json({ data: { added: added.added } }, { status: 201 });
  }

  const parsed = holidaySchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors = firstFieldErrors(z.flattenError(parsed.error).fieldErrors);
    return NextResponse.json(
      {
        error: fieldErrors.date ?? fieldErrors.name ?? "holidays.errors.invalidDate",
        fieldErrors,
      },
      { status: 400 },
    );
  }

  const result = await addHoliday(parsed.data.date, session.user.id, parsed.data.name ?? null);
  if (!result.ok) {
    const status = result.error === "holidays.errors.duplicate" ? 400 : 500;
    return NextResponse.json({ error: result.error }, { status });
  }

  return NextResponse.json(
    { data: { id: result.id, date: parsed.data.date } },
    { status: 201 },
  );
}
