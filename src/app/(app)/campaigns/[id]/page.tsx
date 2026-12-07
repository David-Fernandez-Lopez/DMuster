import { notFound, redirect } from "next/navigation";

import EmptyState from "@/components/ui/EmptyState";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { getCampaignForUser } from "@/lib/campaignService";

/**
 * The campaign's Resumen tab. For now only its description; RW-16 fills it with the next session, the character and the figures.
 *
 * @param {{ params: Promise<{ id: string }> }} props
 * @returns {Promise<JSX.Element>}
 */
export default async function CampaignSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { id } = await params;
  const campaign = await getCampaignForUser(id, session.user.id);
  if (!campaign) {
    notFound();
  }
  const { t } = await getServerTranslation();

  if (!campaign.description) {
    return <EmptyState illustration="scroll" title={t("campaigns.summary.emptyTitle")} text={t("campaigns.summary.emptyText")} />;
  }
  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      <h2 className="text-label font-bold uppercase text-ink-muted">{t("campaigns.summary.about")}</h2>
      <p className="mt-2 whitespace-pre-line text-body text-ink">{campaign.description}</p>
    </section>
  );
}
