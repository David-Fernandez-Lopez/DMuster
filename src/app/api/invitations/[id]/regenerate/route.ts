import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { regenerateInvitation } from "@/lib/invitationService";
import { mailInvitation } from "@/lib/invitationMailRoute";
import { invitationUrl } from "@/lib/invitationUrl";

type RouteContext = { params: Promise<{ id: string }> };

const ERROR_STATUS: Record<string, number> = {
  "invitations.errors.notFound": 404,
  "invitations.errors.forbidden": 403,
  "invitations.errors.alreadyAccepted": 400,
  "invitations.errors.archived": 400,
  "invitations.errors.emailTaken": 400,
};

/**
 * POST /api/invitations/[id]/regenerate — resends an invitation as a fresh link (RW-33): the old one stops working and a new one
 * is created for the same email, campaign and role. Allowed to its inviter and to any DM of its campaign, checked here through
 * the service. Ladder: 401 → 404 (missing) → 403 (not allowed) → 400 (accepted, archived, email now registered). The one-time
 * link comes back only in this response, and with SMTP the fresh link is emailed too (`emailSent`, RW-34).
 *
 * @param {Request} request - The incoming request.
 * @param {RouteContext} context - Route context with the async `params`.
 * @returns {Promise<NextResponse>} 201, 400, 401, 403, 404, or 500.
 */
export async function POST(request: Request, { params }: RouteContext): Promise<NextResponse> {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "invitations.errors.unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await regenerateInvitation(id, session.user.id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: ERROR_STATUS[result.error] ?? 500 });
  }

  const url = invitationUrl(result.token, request.url);
  const emailSent = await mailInvitation(session.user, result.invitation, url);

  return NextResponse.json(
    { data: { invitation: result.invitation, url, emailSent } },
    { status: 201 },
  );
}
