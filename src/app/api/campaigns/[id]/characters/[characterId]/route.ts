import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { getCampaignRole } from "@/lib/authz";
import { updateCharacter } from "@/lib/characterService";
import { statusForDiceError } from "@/lib/diceEventHttp";
import { firstFieldErrors } from "@/lib/validation/auth";
import { characterUpdateSchema } from "@/lib/validation/character";

type RouteContext = { params: Promise<{ id: string; characterId: string }> };

/**
 * PUT /api/campaigns/[id]/characters/[characterId] — edits a character's name,
 * concept and (once closed) epitaph. Its player or a DM of the campaign:
 * non-member → 404, anyone else → 403.
 *
 * @param {Request} request - The incoming request with the JSON body.
 * @param {RouteContext} context - Route context with the async `params`.
 * @returns {Promise<NextResponse>} 200, 400, 401, 403, 404, or 500.
 */
export async function PUT(request: Request, { params }: RouteContext): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "characters.errors.unauthorized" }, { status: 401 });
  }

  const { id, characterId } = await params;
  if ((await getCampaignRole(session.user.id, id)) === null) {
    return NextResponse.json({ error: "characters.errors.notFound" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = characterUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "characters.errors.validation",
        fieldErrors: firstFieldErrors(z.flattenError(parsed.error).fieldErrors),
      },
      { status: 400 },
    );
  }

  const result = await updateCharacter(id, characterId, session.user.id, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: statusForDiceError(result.error) });
  }
  return NextResponse.json({ data: { id: result.characterId } });
}
