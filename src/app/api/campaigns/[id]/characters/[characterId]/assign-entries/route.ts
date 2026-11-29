import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getCampaignRole } from "@/lib/authz";
import { assignPreviousEntries } from "@/lib/characterService";
import { statusForDiceError } from "@/lib/diceEventHttp";

type RouteContext = { params: Promise<{ id: string; characterId: string }> };

/**
 * POST /api/campaigns/[id]/characters/[characterId]/assign-entries — gives the
 * character its player's entries in the campaign that have no character yet.
 * No body. Its player or a DM of the campaign: non-member → 404, anyone else → 403.
 *
 * @param {Request} _request - The incoming request (unused).
 * @param {RouteContext} context - Route context with the async `params`.
 * @returns {Promise<NextResponse>} 200 with `{ count }`, 401, 403, 404, or 500.
 */
export async function POST(_request: Request, { params }: RouteContext): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "characters.errors.unauthorized" }, { status: 401 });
  }

  const { id, characterId } = await params;
  if ((await getCampaignRole(session.user.id, id)) === null) {
    return NextResponse.json({ error: "characters.errors.notFound" }, { status: 404 });
  }

  const result = await assignPreviousEntries(id, characterId, session.user.id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: statusForDiceError(result.error) });
  }
  return NextResponse.json({ data: { count: result.count } });
}
