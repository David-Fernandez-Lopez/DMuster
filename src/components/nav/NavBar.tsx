import Link from "next/link";

import { logout } from "@/app/(auth)/actions";
import BrandMark from "@/components/nav/BrandMark";
import NavLinks, { type NavLinkItem } from "@/components/nav/NavLinks";
import NavMenu from "@/components/nav/NavMenu";
import Logo from "@/components/ui/Logo";
import WoodBar from "@/components/ui/WoodBar";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { getPendingDayCount } from "@/lib/availabilityService";
import { isDmOfAnyCampaign } from "@/lib/authz";

/**
 * The wooden navigation bar (RW-14), rendered above every authenticated page by the `(app)` layout. It is a server component: it reads
 * who is signed in, whether they are a DM of some campaign (Gestionar festivos only shows to them) and how many days «Mi disponibilidad»
 * still asks them to answer; all interactivity lives in its children.
 *
 * From `xl` (1280 px) it shows four destinations in a row with the counter on «Mi disponibilidad», and the logo turns now and then
 * (`BrandMark`). The ☰ (`NavMenu`, which turns) is there at every width: below `xl` it holds every destination and carries the counter;
 * from `xl` only Estadísticas, Gestionar festivos, Perfil and logout. It sticks to the top at `z-10`, over the `Panel` overlay's `z-[5]`.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function NavBar() {
  const { t } = await getServerTranslation();
  const session = await auth();
  const userId = session?.user?.id;
  const [canManageHolidays, pending] = userId
    ? await Promise.all([isDmOfAnyCampaign(userId), getPendingDayCount(userId)])
    : [false, 0];
  const pendingLabel = t("nav.pendingDays", { count: pending });

  const primaryItems: NavLinkItem[] = [
    { href: "/", label: t("nav.calendar") },
    { href: "/sessions", label: t("nav.sessions") },
    { href: "/availability", label: t("nav.availability"), badge: pending, badgeLabel: pendingLabel },
    { href: "/campaigns", label: t("nav.campaigns") },
  ];

  // Not used often enough for a place in the bar: they live in the ☰ at every width.
  const menuItems: NavLinkItem[] = [
    { href: "/statistics", label: t("nav.statistics") },
    ...(canManageHolidays ? [{ href: "/holidays", label: t("holidays.manage") }] : []),
    { href: "/profile", label: t("nav.profile") },
  ];

  return (
    <div className="sticky top-0 z-10 xl:px-4 xl:pt-3" data-fairy-nav>
      <WoodBar className="mx-auto max-w-wide rounded-t-none px-4 py-2 xl:rounded-t-[var(--radius-card)] xl:px-5">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-full text-wood-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wood-ink"
        >
          <Logo tone="wood" className="h-7 w-7 xl:hidden" />
          <BrandMark className="hidden h-7 w-7 xl:block" />
          <span
            className="dm-wood-text font-display text-name font-semibold tracking-wide"
            data-fairy-perch="logo"
            data-fairy-perch-side="end"
            data-fairy-perch-at="0.2"
          >
            {t("common.appName")}
          </span>
        </Link>

        {/* Desktop (xl+): the main destinations in a row, with room after the wordmark for the fairy to sit beside it. */}
        <div className="ml-10 hidden items-center xl:flex">
          <NavLinks items={primaryItems} label={t("nav.primary")} />
        </div>

        {/* The ☰ at every width, at the right end. */}
        <NavMenu
          primaryItems={primaryItems}
          menuItems={menuItems}
          logout={logout}
          pending={pending}
          labels={{
            open: t("nav.openMenu"),
            close: t("nav.closeMenu"),
            logout: t("nav.logout"),
            pending: pendingLabel,
          }}
        />
      </WoodBar>
    </div>
  );
}
