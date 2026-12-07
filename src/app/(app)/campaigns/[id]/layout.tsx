import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import CampaignHeader from "@/components/campaigns/CampaignHeader";
import Icon from "@/components/ui/Icon";
import Tabs from "@/components/ui/Tabs";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { getCampaignHeader } from "@/lib/campaignService";

/**
 * A campaign's own page (RW-15): the way back, the wooden header and the route tabs Resumen · Jugadores · Críticos y pifias ·
 * Ajustes (DMs only), with the chosen tab below. Non-members (and unknown ids) get the not-found page, hiding that the
 * campaign exists. A layout is not run again when switching tabs, so each page still checks the viewer itself.
 *
 * @param {{ children: React.ReactNode; params: Promise<{ id: string }> }} props
 * @returns {Promise<JSX.Element>}
 */
export default async function CampaignLayout({
  children,
  params,
}: Readonly<{ children: React.ReactNode; params: Promise<{ id: string }> }>) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { id } = await params;
  const data = await getCampaignHeader(id, session.user.id);
  if (!data) {
    notFound();
  }
  const { t } = await getServerTranslation();
  const base = `/campaigns/${id}`;

  return (
    <main className="mx-auto w-full max-w-wide flex-1 px-6 py-8">
      <Link href="/campaigns" className="inline-flex min-h-[44px] items-center gap-1 text-ui font-semibold text-ground-ink hover:underline">
        <Icon name="arrow-left" />
        {t("campaigns.back")}
      </Link>
      <div className="mt-2 mb-4">
        <CampaignHeader data={data} t={t} />
      </div>
      <Suspense>
        <Tabs
          label={t("campaigns.tabs.label")}
          items={[
            { href: base, label: t("campaigns.tabs.summary"), exact: true },
            { href: `${base}/players`, label: t("campaigns.tabs.players") },
            { href: `${base}/rolls`, label: t("campaigns.tabs.rolls") },
            ...(data.viewerIsDm ? [{ href: `${base}/settings`, label: t("campaigns.tabs.settings") }] : []),
          ]}
        />
      </Suspense>
      {children}
    </main>
  );
}
