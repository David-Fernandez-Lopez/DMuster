import Link from "next/link";
import { redirect } from "next/navigation";

import CampaignForm from "@/components/campaigns/CampaignForm";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { listSystemOptions } from "@/lib/campaignService";
import Icon from "@/components/ui/Icon";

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

  const [{ t }, systems] = await Promise.all([getServerTranslation(), listSystemOptions()]);

  return (
    <main className="mx-auto w-full max-w-form flex-1 px-6 py-8">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-1 text-ui font-semibold text-brand hover:underline"
      >
        <Icon name="arrow-left" />
        {t("common.back")}
      </Link>

      <h1 className="mt-4 mb-6 font-display text-title font-semibold text-ground-ink">
        {t("campaigns.new")}
      </h1>

      <CampaignForm systems={systems} />
    </main>
  );
}
