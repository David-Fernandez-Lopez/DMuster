import type { TFunction } from "i18next";
import { redirect } from "next/navigation";

import CampaignCard from "@/components/campaigns/CampaignCard";
import CampaignSection from "@/components/campaigns/CampaignSection";
import { CampaignRole } from "@/generated/prisma/enums";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import {
  type CampaignWithRole,
  listCampaignsForUser,
} from "@/lib/campaignService";
import {
  type CharacterRow,
  countUnassignedEntriesByPlayer,
  listCharactersOfUser,
  pairKey,
  type UnassignedEntryCount,
} from "@/lib/characterService";
import ButtonLink from "@/components/ui/ButtonLink";
import EmptyState from "@/components/ui/EmptyState";

/** What a player's card needs to show their character block. */
type ViewerCharacters = {
  viewer: { userId: string; name: string };
  locale: string;
  characters: CharacterRow[];
  unassigned: Map<string, UnassignedEntryCount>;
};

/**
 * Renders a group's body: the list of campaign cards, or a muted hint when the
 * group is empty (keeps the two desktop columns aligned).
 *
 * @param {CampaignWithRole[]} campaigns - Campaigns in this group.
 * @param {string} emptyHint - Translated hint shown when the group is empty.
 * @param {string} viewerId - Id of the signed-in user, forwarded to each card.
 * @param {TFunction} t - Server-side translation function.
 * @param {ViewerCharacters} characters - The viewer's characters, for the player cards.
 * @returns {JSX.Element} The list or the empty hint.
 */
function renderGroupBody(
  campaigns: CampaignWithRole[],
  emptyHint: string,
  viewerId: string,
  t: TFunction,
  characters: ViewerCharacters,
) {
  if (campaigns.length === 0) {
    return <p className="text-ui text-ground-ink">{emptyHint}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {campaigns.map((campaign) => (
        <CampaignCard
          key={campaign.id}
          campaign={campaign}
          viewerId={viewerId}
          t={t}
          character={
            campaign.role === CampaignRole.PLAYER
              ? {
                  viewer: characters.viewer,
                  locale: characters.locale,
                  characters: characters.characters.filter((c) => c.campaignId === campaign.id),
                  unassigned: characters.unassigned.get(pairKey(campaign.id, viewerId)) ?? { critical: 0, fumble: 0 },
                }
              : null
          }
        />
      ))}
    </ul>
  );
}

/**
 * Campaigns list page. Shows the campaigns the session user belongs to, split
 * into groups — where they are DM, where they are a player and the archived ones.
 * On desktop the groups are columns (a third one for the archived, when there are any); on mobile they are collapsible accordions (DM
 * open, player collapsed). Reads directly through the service layer; mutations
 * go through the API.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function CampaignsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { t, locale } = await getServerTranslation();
  const [campaigns, ownCharacters, unassigned] = await Promise.all([
    listCampaignsForUser(session.user.id),
    listCharactersOfUser(session.user.id),
    countUnassignedEntriesByPlayer({ userId: session.user.id }),
  ]);
  const characters: ViewerCharacters = {
    viewer: { userId: session.user.id, name: session.user.name ?? "" },
    locale,
    characters: ownCharacters,
    unassigned,
  };

  const activeCampaigns = campaigns.filter((c) => c.archivedAt === null);
  const archivedCampaigns = campaigns.filter((c) => c.archivedAt !== null);
  const dmCampaigns = activeCampaigns.filter((c) => c.role === CampaignRole.DM);
  const playerCampaigns = activeCampaigns.filter(
    (c) => c.role === CampaignRole.PLAYER,
  );

  return (
    <main className="mx-auto w-full max-w-wide flex-1 px-6 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-title font-semibold text-ground-ink">
          {t("campaigns.title")}
        </h1>
        <ButtonLink
          variant="primary"
          href="/campaigns/new"
          className="shrink-0"
        >
          {t("campaigns.new")}
        </ButtonLink>
      </div>

      {campaigns.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            illustration="scroll"
            title={t("campaigns.empty")}
            text={t("campaigns.emptyHint")}
            action={{ label: t("campaigns.new"), href: "/campaigns/new" }}
          />
        </div>
      ) : (
        <div
          className={`mt-6 flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-6 md:items-start ${
            archivedCampaigns.length > 0 ? "lg:grid-cols-3" : ""
          }`}
        >
          <CampaignSection
            title={t("campaigns.groups.dm")}
            count={dmCampaigns.length}
            defaultOpen
          >
            {renderGroupBody(
              dmCampaigns,
              t("campaigns.groups.dmEmpty"),
              session.user.id,
              t,
              characters,
            )}
          </CampaignSection>
          <CampaignSection
            title={t("campaigns.groups.player")}
            count={playerCampaigns.length}
            defaultOpen={false}
          >
            {renderGroupBody(
              playerCampaigns,
              t("campaigns.groups.playerEmpty"),
              session.user.id,
              t,
              characters,
            )}
          </CampaignSection>
          {archivedCampaigns.length > 0 ? (
            <CampaignSection
              title={t("campaigns.groups.archived")}
              count={archivedCampaigns.length}
              defaultOpen={false}
            >
              {renderGroupBody(
                archivedCampaigns,
                t("campaigns.groups.archivedEmpty"),
                session.user.id,
                t,
                characters,
              )}
            </CampaignSection>
          ) : null}
        </div>
      )}
    </main>
  );
}
