import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { isDmOfAnyCampaign } from "@/lib/authz";
import { removeHoliday, removeHolidayGroup } from "@/lib/holidayService";

type RouteContext = { params: Promise<{ id: string }> };

/** Maps a failed removal to its status: a dependent session is a 400, a missing holiday a 404. */
const ERROR_STATUS: Record<string, number> = {
  "holidays.errors.notFound": 404,
  "holidays.errors.hasSessions": 400,
};

/**
 * DELETE /api/holidays/[id] — removes a holiday. Restricted to a user who is DM
 * of at least one campaign (no global admin role — CLAUDE.md §4). Ladder:
 * 401 → 403 (not DM-of-any) → 404 when the holiday does not exist → 400 when a
 * confirmed session still depends on the date.
 *
 * With `?scope=group` it removes every day of the range the holiday came with (RW-31), all or nothing.
 *
 * @param {Request} request - The incoming request.
 * @param {RouteContext} context - Route context with the async `params`.
 * @returns {Promise<NextResponse>} 200, 400, 401, 403, 404, or 500.
 */
export async function DELETE(
  request: Request,
  { params }: RouteContext,
): Promise<NextResponse> {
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

  const { id } = await params;

  if (new URL(request.url).searchParams.get("scope") === "group") {
    const group = await removeHolidayGroup(id, session.user.id);
    if (!group.ok) {
      return NextResponse.json({ error: group.error }, { status: ERROR_STATUS[group.error] ?? 500 });
    }
    return NextResponse.json({ data: { id, removed: group.removed } });
  }

  const result = await removeHoliday(id, session.user.id);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: ERROR_STATUS[result.error] ?? 500 },
    );
  }

  return NextResponse.json({ data: { id: result.id } });
}
