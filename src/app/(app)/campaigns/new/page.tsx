import Link from "next/link";
import { redirect } from "next/navigation";

import CampaignForm from "@/components/campaigns/CampaignForm";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { listSystemOptions, listUsedColorSlots } from "@/lib/campaignService";
import Icon from "@/components/ui/Icon";
import WoodHeader from "@/components/ui/WoodHeader";

/**
 * New campaign page. Any authenticated user may create a campaign (becoming its
 * DM). Renders the shared campaign form in create mode.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function NewCampaignPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const [{ t }, systems, usedColorSlots] = await Promise.all([
    getServerTranslation(),
    listSystemOptions(),
    listUsedColorSlots(),
  ]);

  return (
    <main className="mx-auto w-full max-w-form flex-1 px-6 py-8">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-1 text-ui font-semibold text-ground-ink hover:underline"
      >
        <Icon name="arrow-left" />
        {t("campaigns.title")}
      </Link>

      <div className="mt-3">
        <WoodHeader
          as="h1"
          title={t("campaigns.new")}
          subtitle={t("campaigns.newHint")}
          className="rounded-[var(--radius-card)]"
        />
      </div>

      <div className="mt-4 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4 sm:p-6">
        <CampaignForm systems={systems} usedColorSlots={usedColorSlots} />
      </div>
    </main>
  );
}
