import type { TFunction } from "i18next";
import Link from "next/link";

import { logoutToInvitation } from "@/app/(auth)/actions";
import AuthAlert from "@/components/auth/AuthAlert";
import AuthCard from "@/components/auth/AuthCard";
import AuthHeader from "@/components/auth/AuthHeader";
import AcceptInviteForm from "@/components/auth/AcceptInviteForm";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { getInvitationForToken } from "@/lib/invitationService";
import { maskEmail } from "@/lib/maskEmail";
import Button from "@/components/ui/Button";
import CampaignBadge from "@/components/ui/CampaignBadge";
import Logo from "@/components/ui/Logo";
import Rune from "@/components/ui/Rune";
import Wood from "@/components/ui/Wood";

type InvitePageProps = { params: Promise<{ token: string }> };

/**
 * Plain, form-less explanation for a non-acceptable invitation link
 * (unresolvable, expired, revoked, or already used) with a way back to login.
 *
 * @param {{ t: TFunction; messageKey: string }} props - Translator and the
 *   i18n key explaining why the link can't be used.
 * @returns {JSX.Element}
 */
function InvitationNotice({ t, messageKey }: { t: TFunction; messageKey: string }) {
  return (
    <>
      <AuthHeader title={t("common.appName")} motto={t("auth.motto")} />
      <AuthCard title={t("invitations.accept.title")}>
        <AuthAlert>{t(messageKey)}</AuthAlert>
        <Link href="/login" className="inline-flex min-h-[44px] items-center justify-center text-ui font-semibold text-brand hover:underline">
          {t("invitations.accept.backToLogin")}
        </Link>
      </AuthCard>
    </>
  );
}

/**
 * Public invitation accept page. Resolves the raw token from the URL and
 * renders one of three states:
 * - Unresolvable, expired, revoked, or already-used → a plain explanation and
 *   a link back to `/login`, **never a form**.
 * - Pending, but a session already exists → a "signed in as X" notice with a
 *   sign-out control that returns to this same link, so a visitor in a shared
 *   or already-used browser can switch accounts without losing it.
 * - Pending, anonymous → the accept form, email fixed and read-only.
 *
 * Deliberately reachable with or without a session: `src/proxy.ts` excludes
 * `/invite` from both the protected-route redirect and the "already signed
 * in" bounce that `/login` gets, so the second branch above is actually
 * reachable instead of the visitor silently landing on `/`.
 *
 * @param {InvitePageProps} props - Route props with the async `params`.
 * @returns {Promise<JSX.Element>}
 */
export default async function InvitePage({ params }: InvitePageProps) {
  const { token } = await params;
  const { t } = await getServerTranslation();
  const result = await getInvitationForToken(token);

  if (!result.ok) {
    return <InvitationNotice t={t} messageKey={result.error} />;
  }

  if (result.invitation.status !== "pending") {
    const messageKey =
      result.invitation.status === "accepted"
        ? "invitations.errors.alreadyAccepted"
        : `invitations.errors.${result.invitation.status}`;
    return <InvitationNotice t={t} messageKey={messageKey} />;
  }

  const { invitation } = result;
  const session = await auth();

  const { campaign } = invitation;

  return (
    <>
      <p className="flex items-center justify-center gap-2 font-display text-name font-semibold text-ground-ink">
        <Logo className="h-8 w-8" />
        {t("common.appName")}
      </p>
      <Wood className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] p-6 text-center">
        <p className="text-label font-bold uppercase text-wood-muted">
          {t(campaign ? "invitations.accept.invitesToTable" : "invitations.accept.invitesToApp", {
            name: invitation.inviterName,
          })}
        </p>
        {campaign ? <CampaignBadge tag={campaign.tag} colorSlot={campaign.colorSlot} shape="circle" /> : null}
        <h1 className="dm-wood-text break-words font-display text-title font-semibold text-wood-ink">
          {campaign ? campaign.name : t("common.appName")}
        </h1>
        {campaign ? (
          <p className="text-ui text-wood-muted">
            {[campaign.systemName, t("invitations.accept.playersAtTable", { count: campaign.playerCount })]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
        <Rune name="mannaz" size={18} />
      </Wood>

      <AuthCard title={t("invitations.accept.createTitle")}>
        {session?.user ? (
          <>
            <p className="text-ui text-ink-muted">{t("invitations.accept.signedIn", { name: session.user.name })}</p>
            <form action={logoutToInvitation}>
              <input type="hidden" name="token" value={token} />
              <Button variant="secondary" type="submit" className="w-full">
                {t("invitations.accept.signOut")}
              </Button>
            </form>
          </>
        ) : (
          // Masked, because this page is public and reading it is passive: no
          // session, no consumption of the token, no `acceptedAt`, nothing the
          // group could ever notice. Whoever ends up holding the link — a
          // forward, a shared browser's history, an access log, since the token
          // travels in the path — learned who it was for and which campaign,
          // before deciding whether to use it. The masked form still lets the
          // intended recipient recognise their own address.
          <AcceptInviteForm
            token={token}
            email={maskEmail(invitation.email)}
            joins={Boolean(campaign)}
            asPlayer={Boolean(campaign) && invitation.role !== "DM"}
          />
        )}
      </AuthCard>
    </>
  );
}
