import { NextResponse } from "next/server";

import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { buildYear } from "@/lib/cronica/cronicaService";
import { isCronicaOpen } from "@/lib/cronica/opening";

const YEAR = 2026;

/**
 * GET /api/cronica/2026 — the signed-in user's chronicle of the year: their
 * figures, the group's, campaign names and colours, and the holidays. Always
 * the caller's own: no parameter can ask for someone else's. Closed (404)
 * until the chronicle opens (CR-09); 404 too for someone in no campaign.
 *
 * @returns {Promise<NextResponse>} 200, 401, 404 or 500.
 */
export async function GET(): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "cronica.errors.unauthorized" }, { status: 401 });
  }
  if (!isCronicaOpen()) {
    return NextResponse.json({ error: "cronica.errors.notFound" }, { status: 404 });
  }

  try {
    const { t, locale } = await getServerTranslation();
    const year = await buildYear(session.user.id, YEAR, { t, locale });
    if (!year) {
      return NextResponse.json({ error: "cronica.errors.notFound" }, { status: 404 });
    }
    return NextResponse.json({ data: year });
  } catch (error) {
    console.error("[CRONICA/YEAR] Failed to build the chronicle:", error);
    return NextResponse.json({ error: "cronica.errors.unknown" }, { status: 500 });
  }
}
