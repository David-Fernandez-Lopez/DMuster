import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import CronicaBanner from "@/components/cronica/CronicaBanner";
import PeriodSelect from "@/components/statistics/PeriodSelect";
import Tabs from "@/components/ui/Tabs";
import WoodHeader from "@/components/ui/WoodHeader";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { getCronicaEntry } from "@/lib/cronica/entryService";
import { getAvailablePeriods } from "@/lib/statistics/statisticsService";

/**
 * Shell of the statistics section: the wooden title, the period selector and the three
 * tabs, shared by every tab. Only signed-in users get in. The period lives in
 * the URL, so the selector and the tabs read it themselves (hence `Suspense`).
 *
 * @param {{ children: React.ReactNode }} props - The active tab's page.
 * @returns {Promise<JSX.Element>}
 */
export default async function StatisticsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { t } = await getServerTranslation();
  const [periods, entry] = await Promise.all([getAvailablePeriods(), getCronicaEntry(session.user.id)]);

  return (
    <main className="mx-auto w-full max-w-wide flex-1 px-4 py-[18px] md:px-8 md:py-7">
      <div className="relative mb-[14px]">
        <WoodHeader as="h1" wrap rune="ansuz" title={t("statistics.title")} className="rounded-[var(--radius-card)]" />
        {/* Under the header on a phone, inside it (clear of the rune) from `md`. */}
        <div className="mt-3 flex justify-end md:absolute md:top-1/2 md:right-16 md:mt-0 md:-translate-y-1/2">
          <Suspense>
            <PeriodSelect periods={periods} />
          </Suspense>
        </div>
      </div>
      {entry.link ? (
        <div className="mb-[14px]">
          <Link
            href="/cronica/2026"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-control)] px-1 text-ui font-bold text-brand underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <svg viewBox="0 0 26 26" width="16" height="16" aria-hidden="true">
              <polygon points="13,1 24,7 24,19 13,25 2,19 2,7" style={{ fill: "currentColor" }} />
            </svg>
            {t("cronica.entry.link")}
          </Link>
        </div>
      ) : null}
      {entry.banner ? <div className="mb-[14px]"><CronicaBanner /></div> : null}
      <Suspense>
        <Tabs
          label={t("statistics.tabs.label")}
          preserveParams={["period"]}
          items={[
            { href: "/statistics/group", label: t("statistics.tabs.group") },
            { href: "/statistics/campaigns", label: t("statistics.tabs.campaigns") },
            { href: "/statistics/me", label: t("statistics.tabs.me") },
          ]}
        />
      </Suspense>
      {children}
    </main>
  );
}
