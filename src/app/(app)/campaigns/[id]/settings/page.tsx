import { notFound, redirect } from "next/navigation";

import ArcManager from "@/components/campaigns/ArcManager";
import CampaignForm from "@/components/campaigns/CampaignForm";
import DangerZone from "@/components/campaigns/DangerZone";
import { CampaignRole } from "@/generated/prisma/enums";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { listCampaignArcs } from "@/lib/campaignArcService";
import { getCampaignForUser, getSettingsFacts, listSystemOptions, listUsedColorSlots } from "@/lib/campaignService";

type CampaignSettingsPageProps = { params: Promise<{ id: string }> };

/**
 * The campaign's Ajustes tab (RW-15), for its DMs only: anyone else gets the not-found page (the API still answers 403
 * regardless). Holds the campaign's details, the arcs and the
 * danger zone, in two columns on a wide screen. An archived campaign is read-only, so all that is left is the danger zone.
 *
 * @param {CampaignSettingsPageProps} props - Route props with the async `params`.
 * @returns {Promise<JSX.Element>}
 */
export default async function CampaignSettingsPage({
  params,
}: CampaignSettingsPageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { id } = await params;
  const campaign = await getCampaignForUser(id, session.user.id);
  if (!campaign || campaign.role !== CampaignRole.DM) {
    notFound();
  }

  const facts = await getSettingsFacts(campaign.id);
  const dangerZone = (
    <DangerZone
      campaignId={campaign.id}
      campaignName={campaign.name}
      archived={campaign.archivedAt !== null}
      viewerId={session.user.id}
      canLeave={facts.dmCount > 1}
    />
  );

  if (campaign.archivedAt !== null) {
    const { t } = await getServerTranslation();
    return (
      <div className="flex max-w-form flex-col gap-3" data-tab-content>
        <p className="text-ui text-ground-ink">{t("campaigns.archivedReadOnly")}</p>
        {dangerZone}
      </div>
    );
  }

  const [usedColorSlots, arcs, systems] = await Promise.all([
    listUsedColorSlots(campaign.id),
    listCampaignArcs(campaign.id),
    listSystemOptions(campaign.systemId),
  ]);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2" data-tab-content>
      <div className="min-w-0 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
        <CampaignForm
          campaign={{
            id: campaign.id,
            name: campaign.name,
            tag: campaign.tag,
            description: campaign.description,
            colorSlot: campaign.colorSlot,
            systemId: campaign.systemId,
            showDmRolls: campaign.showDmRolls,
          }}
          usedColorSlots={usedColorSlots}
          systems={systems}
          systemLocked={facts.hasEntries}
        />
      </div>

      {/* The sections bring their own top margin for a single column; here the gap spaces them. */}
      <div className="flex min-w-0 flex-col gap-6 [&>*]:mt-0">
        {/* The key resets the name fields when the arcs change. */}
        <ArcManager key={arcs.map((arc) => `${arc.id}:${arc.name}`).join("|")} campaignId={campaign.id} arcs={arcs} />
        {dangerZone}
      </div>
    </div>
  );
}
