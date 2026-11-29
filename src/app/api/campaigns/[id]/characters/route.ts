import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { getCampaignRole } from "@/lib/authz";
import { createCharacter, listCharacters } from "@/lib/characterService";
import { statusForDiceError } from "@/lib/diceEventHttp";
import { firstFieldErrors } from "@/lib/validation/auth";
import { characterCreateSchema } from "@/lib/validation/character";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/campaigns/[id]/characters — the campaign's characters, current and
 * past. Any member may read them; non-members get 404.
 *
 * @param {Request} _request - The incoming request (unused).
 * @param {RouteContext} context - Route context with the async `params`.
 * @returns {Promise<NextResponse>} 200, 401, 404, or 500.
 */
export async function GET(_request: Request, { params }: RouteContext): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "characters.errors.unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if ((await getCampaignRole(session.user.id, id)) === null) {
    return NextResponse.json({ error: "characters.errors.notFound" }, { status: 404 });
  }

  try {
    return NextResponse.json({ data: await listCharacters(id) });
  } catch (error) {
    console.error("[CHARACTERS/LIST] Failed to list characters:", error);
    return NextResponse.json({ error: "characters.errors.unknown" }, { status: 500 });
  }
}

/**
 * POST /api/campaigns/[id]/characters — creates a player's character; with
 * `close`, changes it (the active one is closed and kept as history). The
 * player themselves or a DM of the campaign: non-member → 404, anyone else → 403.
 *
 * @param {Request} request - The incoming request with the JSON body.
 * @param {RouteContext} context - Route context with the async `params`.
 * @returns {Promise<NextResponse>} 201, 400, 401, 403, 404, or 500.
 */
export async function POST(request: Request, { params }: RouteContext): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "characters.errors.unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if ((await getCampaignRole(session.user.id, id)) === null) {
    return NextResponse.json({ error: "characters.errors.notFound" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = characterCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "characters.errors.validation",
        fieldErrors: firstFieldErrors(z.flattenError(parsed.error).fieldErrors),
      },
      { status: 400 },
    );
  }

  const result = await createCharacter(id, session.user.id, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: statusForDiceError(result.error) });
  }
  return NextResponse.json({ data: { id: result.characterId } }, { status: 201 });
}
