import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import CalendarFeedSection from "@/components/profile/CalendarFeedSection";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm";
import CloseAllSessionsButton from "@/components/profile/CloseAllSessionsButton";
import EditIdentityButton from "@/components/profile/EditIdentityButton";
import ColorVisionSelector from "@/components/profile/ColorVisionSelector";
import InvitationsSection from "@/components/profile/InvitationsSection";
import LocaleSelector from "@/components/profile/LocaleSelector";
import ProfileCard from "@/components/profile/ProfileCard";
import ThemeSelector from "@/components/profile/ThemeSelector";
import Avatar from "@/components/ui/Avatar";
import WoodHeader from "@/components/ui/WoodHeader";
import { CampaignRole } from "@/generated/prisma/enums";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { isDmOfAnyCampaign } from "@/lib/authz";
import { getFeedUrlForUser } from "@/lib/calendarFeedService";
import { listCampaignsForUser } from "@/lib/campaignService";
import { type InvitationDto, listInvitations } from "@/lib/invitationService";
import { resolveTheme, THEME_COOKIE } from "@/lib/theme";
import { countSessions } from "@/lib/userService";

/**
 * Profile page (RW-26): a wooden header with who you are, an index, and the cards Preferencias, Calendario, Seguridad and,
 * for a DM of some campaign, Invitaciones. Requires an authenticated session (the proxy redirects anonymous users; checked
 * again here).
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { t } = await getServerTranslation();

  // Mirror the root layout: device cookie wins, else the persisted `User.theme`,
  // so the segmented control reflects the saved choice on a fresh browser.
  const cookieTheme = (await cookies()).get(THEME_COOKIE)?.value;
  const initialTheme = resolveTheme(cookieTheme, session.user.theme) ?? null;

  // Invitations (roadmap #24): only a DM of at least one campaign may send
  // them (no global admin role — CLAUDE.md §4), same signal as /holidays.
  const isDm = await isDmOfAnyCampaign(session.user.id);
  const [calendarFeedUrl, campaigns, sessionCount, invitations] = await Promise.all([
    getFeedUrlForUser(session.user.id),
    listCampaignsForUser(session.user.id),
    countSessions(session.user.id),
    isDm ? listInvitations(session.user.id) : Promise.resolve([] as InvitationDto[]),
  ]);
  const dmCampaigns = campaigns
    .filter((campaign) => campaign.role === CampaignRole.DM && !campaign.archivedAt)
    .map((campaign) => ({ id: campaign.id, name: campaign.name, tag: campaign.tag }));
  const liveCount = campaigns.filter((campaign) => !campaign.archivedAt).length;

  const name = session.user.name ?? "";
  const sections = [
    { id: "preferencias", title: t("profile.preferences") },
    { id: "calendario", title: t("profile.calendarFeed.title") },
    { id: "seguridad", title: t("profile.security.title") },
    ...(isDm ? [{ id: "invitaciones", title: t("invitations.title") }] : []),
  ];

  return (
    <main className="mx-auto w-full max-w-list flex-1 px-4 py-6">
      <WoodHeader
        as="h1"
        wrap
        title={name}
        subtitle={`${session.user.email} · ${t("profile.campaigns", { count: liveCount })}`}
        avatar={<Avatar name={name} initials={session.user.initials} size="lg" />}
        actions={<EditIdentityButton name={name} initials={session.user.initials} />}
        className="rounded-[var(--radius-card)]"
      />

      <nav aria-label={t("profile.index")} className="mt-3">
        <ul className="flex flex-wrap gap-2">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="dm-floating-pill inline-flex min-h-[44px] items-center rounded-full border border-border bg-bg-elevated px-4 text-ui font-semibold text-ink hover:border-brand"
              >
                {section.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-4 flex flex-col gap-4">
        <ProfileCard id="preferencias" title={t("profile.preferences")}>
          <LocaleSelector />
          <ThemeSelector initialTheme={initialTheme} />
          <ColorVisionSelector initialValue={session.user.colorVision} />
        </ProfileCard>

        <ProfileCard id="calendario" title={t("profile.calendarFeed.title")}>
          <CalendarFeedSection initialUrl={calendarFeedUrl} />
        </ProfileCard>

        <ProfileCard id="seguridad" title={t("profile.security.title")}>
          <ChangePasswordForm />
          <div className="border-t-[1px] border-border pt-3">
            <CloseAllSessionsButton sessionCount={sessionCount} />
          </div>
        </ProfileCard>

        {isDm ? (
          <ProfileCard id="invitaciones" title={t("invitations.title")}>
            <InvitationsSection invitations={invitations} dmCampaigns={dmCampaigns} />
          </ProfileCard>
        ) : null}
      </div>
    </main>
  );
}
