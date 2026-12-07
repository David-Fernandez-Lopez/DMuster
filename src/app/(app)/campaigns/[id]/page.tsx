import { notFound, redirect } from "next/navigation";

import AboutCard from "@/components/campaigns/summary/AboutCard";
import NextSessionCard from "@/components/campaigns/summary/NextSessionCard";
import TableCard from "@/components/campaigns/summary/TableCard";
import CharacterCard from "@/components/characters/CharacterCard";
import { CampaignRole } from "@/generated/prisma/enums";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { getCampaignForUser } from "@/lib/campaignService";
import { primaryAction } from "@/lib/campaignSummary";
import { getCampaignSummary } from "@/lib/campaignSummaryService";

/**
 * The campaign's Resumen tab (RW-16): the next session (or the viable days), the player's character, the campaign's description
 * and figures and, on a wide screen, who sits at the table. It has one main action at most (`primaryAction`). An archived
 * campaign shows no next session and nothing that changes it.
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
  const isDm = campaign.role === CampaignRole.DM;
  const archived = campaign.archivedAt !== null;
  const [{ t, locale }, data] = await Promise.all([
    getServerTranslation(),
    getCampaignSummary(id, session.user.id, { isDm, archived }),
  ]);

  const action = primaryAction({
    archived,
    isDm,
    playerCount: data.table.filter((member) => !member.isDm).length,
    session: data.session ? { canJoin: data.session.viewerCanSelfJoin } : null,
  });

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]" data-tab-content>
      <div className="flex min-w-0 flex-col gap-4">
        {archived ? null : (
          <NextSessionCard campaignId={id} viewerId={session.user.id} action={action} data={data} locale={locale} t={t} />
        )}
        {data.character ? (
          <CharacterCard
            campaignId={id}
            campaignName={campaign.name}
            viewer={{ userId: session.user.id, name: session.user.name ?? "" }}
            characters={data.character.characters}
            unassigned={data.character.unassigned}
            criticals={data.character.criticals}
            fumbles={data.character.fumbles}
            readOnly={archived}
            locale={locale}
            t={t}
          />
        ) : null}
        <AboutCard campaignId={id} description={campaign.description} isDm={isDm} figures={data.figures} t={t} />
      </div>
      <TableCard
        campaignId={id}
        canManage={isDm && !archived}
        table={data.table}
        requirements={data.requirements}
        t={t}
        className="hidden lg:block"
      />
    </div>
  );
}
