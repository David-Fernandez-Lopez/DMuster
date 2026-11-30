import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { imageFileName, imageHash, imageScreen } from "@/lib/cronica/imageKey";
import { cronicaImage } from "@/lib/cronica/imageRenderer";
import { isCronicaOpen } from "@/lib/cronica/opening";
import { cronicaCards, cronicaOwner, demoVariant, loadCronicaForRequest } from "@/lib/cronica/request";

const querySchema = z.object({
  p: z.string().max(8),
  demo: z.string().regex(/^[a-z]{1,20}$/).optional(),
});

/** Only the session cookie travels to the renderer (it also carries the language). */
const SESSION_COOKIE = /^(__Secure-)?authjs\.session-token(\.\d+)?$/;

/**
 * Keeps only the session cookie(s) of a `Cookie` header.
 *
 * @param {NextRequest} request - The incoming request.
 * @returns {string} A `Cookie` header with the session alone.
 */
function sessionCookie(request: NextRequest): string {
  return request.cookies
    .getAll()
    .filter((c) => SESSION_COOKIE.test(c.name))
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

/**
 * GET /api/cronica/2026/imagen?p=N|resumen — one screen of the signed-in
 * user's own chronicle as a 1080 × 1920 PNG, to share. Rendered by headless
 * Chromium from `/cronica/2026/imagen` and cached per user, screen, language
 * and data (`X-Cronica-Cache: hit|miss`). No parameter can ask for someone
 * else's chronicle. Closed (404) until the chronicle opens (CR-09).
 *
 * @param {NextRequest} request - `?p=` (1-based screen or `resumen`) and, outside production, `?demo=`.
 * @returns {Promise<NextResponse>} 200 (image/png), 400, 401, 404 or 500.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "cronica.errors.unauthorized" }, { status: 401 });
  }
  if (!isCronicaOpen()) {
    return NextResponse.json({ error: "cronica.errors.notFound" }, { status: 404 });
  }

  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "cronica.errors.notFound" }, { status: 400 });
  }

  try {
    const { t, locale } = await getServerTranslation();
    const demo = demoVariant(parsed.data.demo);
    const year = await loadCronicaForRequest(session.user.id, demo, { t, locale });
    const { cards, hasSummary } = year ? cronicaCards(year) : { cards: [], hasSummary: false };
    const screen = year ? imageScreen(parsed.data.p, cards, hasSummary) : null;
    if (!year || !screen) {
      return NextResponse.json({ error: "cronica.errors.notFound" }, { status: 404 });
    }

    const file = imageFileName(cronicaOwner(session.user.id, demo), screen.card, locale, imageHash(year, screen.card, locale));
    const query = new URLSearchParams({ p: parsed.data.p, ...(demo ? { demo } : {}) }).toString();
    const { png, cached } = await cronicaImage(file, query, sessionCookie(request));

    const name = screen.card === "resumen" ? "resumen" : String(screen.pos);
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="cronica-2026-${name}.png"`,
        "Cache-Control": "private, max-age=300",
        "X-Cronica-Cache": cached ? "hit" : "miss",
      },
    });
  } catch (error) {
    console.error("[CRONICA/IMAGE] Failed to render the chronicle image:", error);
    return NextResponse.json({ error: "cronica.errors.unknown" }, { status: 500 });
  }
}
