import { notFound, redirect } from "next/navigation";

import ArcManager from "@/components/campaigns/ArcManager";
import ArchiveCampaignButton from "@/components/campaigns/ArchiveCampaignButton";
import CampaignForm from "@/components/campaigns/CampaignForm";
import CampaignRequirementsForm from "@/components/campaigns/CampaignRequirementsForm";
import { CampaignRole } from "@/generated/prisma/enums";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { listCampaignArcs } from "@/lib/campaignArcService";
import { getCampaignRequirements } from "@/lib/campaignRequirementsService";
import { getCampaignForUser, listSystemOptions, listUsedColorSlots } from "@/lib/campaignService";

type CampaignSettingsPageProps = { params: Promise<{ id: string }> };

/**
 * The campaign's Ajustes tab (RW-15), for its DMs only: anyone else gets the not-found page (the API still answers 403
 * regardless). Holds the campaign's details, the next session's requirements (roadmap #25, saved separately), the arcs and
 * archiving, in two columns on a wide screen. An archived campaign is read-only, so all that is left is unarchiving it.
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

  const archiveControl = (
    <div className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      <ArchiveCampaignButton
        campaignId={campaign.id}
        campaignName={campaign.name}
        archived={campaign.archivedAt !== null}
      />
    </div>
  );

  if (campaign.archivedAt !== null) {
    const { t } = await getServerTranslation();
    return (
      <div className="flex max-w-form flex-col gap-3" data-tab-content>
        <p className="text-ui text-ground-ink">{t("campaigns.archivedReadOnly")}</p>
        {archiveControl}
      </div>
    );
  }

  const [requirements, usedColorSlots, arcs, systems] = await Promise.all([
    getCampaignRequirements(campaign.id),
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
        />
      </div>

      {/* The sections bring their own top margin for a single column; here the gap spaces them. */}
      <div className="flex min-w-0 flex-col gap-6 [&>*]:mt-0">
        {requirements ? (
          <CampaignRequirementsForm
            campaignId={campaign.id}
            players={requirements.players}
            minPlayers={requirements.minPlayers}
            requirementsWindow={requirements.window}
          />
        ) : null}

        <ArcManager key={arcs.map((arc) => `${arc.id}:${arc.name}`).join("|")} campaignId={campaign.id} arcs={arcs} />
        <div>{archiveControl}</div>
      </div>
    </div>
  );
}
