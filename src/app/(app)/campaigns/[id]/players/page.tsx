import { notFound, redirect } from "next/navigation";

import AddPlayerPicker from "@/components/campaigns/AddPlayerPicker";
import AlwaysOptionalToggle from "@/components/campaigns/AlwaysOptionalToggle";
import PlayerMenu from "@/components/campaigns/PlayerMenu";
import CharacterButton from "@/components/characters/CharacterButton";
import { CampaignRole } from "@/generated/prisma/enums";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import {
  listAssignableUsers,
  listCampaignMembers,
} from "@/lib/campaignPlayerService";
import { getCampaignForUser } from "@/lib/campaignService";
import { countUnassignedEntriesByPlayer, listCharacters, pairKey } from "@/lib/characterService";
import Avatar from "@/components/ui/Avatar";
import CharacterName from "@/components/ui/CharacterName";
import CompactRow from "@/components/ui/CompactRow";

type CampaignPlayersPageProps = { params: Promise<{ id: string }> };

/**
 * The campaign's Jugadores tab (RW-15). Any member may open it; non-members (and unknown ids) get the not-found page.
 *
 * It lists the members with their role and active character (organisation screens put the player first; DMs have none, RW-04).
 * A DM of a live campaign also gets the controls: the ⋯ menu, the character buttons, the "Siempre opcional" switch
 * (roadmap #25.2) and the picker of users not yet in it. For everyone else, and for everyone in an archived campaign, it is
 * read-only and "Siempre opcional" is just a label. The API guards the mutations regardless.
 *
 * @param {CampaignPlayersPageProps} props - Route props with the async `params`.
 * @returns {Promise<JSX.Element>}
 */
export default async function CampaignPlayersPage({
  params,
}: CampaignPlayersPageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { id } = await params;
  const campaign = await getCampaignForUser(id, session.user.id);
  if (!campaign) {
    notFound();
  }
  const canManage = campaign.role === CampaignRole.DM && campaign.archivedAt === null;

  const { t } = await getServerTranslation();
  const [members, assignableUsers, characters, unassigned] = await Promise.all([
    listCampaignMembers(id),
    canManage ? listAssignableUsers(id) : Promise.resolve([]),
    listCharacters(id),
    countUnassignedEntriesByPlayer({ campaignId: id }),
  ]);

  return (
    <div data-tab-content>
      <h2 className="mb-3 font-display text-section font-semibold text-ground-ink">
        {t("campaigns.players.title")}
      </h2>

      {/*
        One list card on a phone; from `lg` each person gets their own card, two to a row and all the same height. A DM's
        stands out (brand tint and, as a card, a thicker brand edge) on top of the word «Máster».
      */}
      <ul className="rounded-[var(--radius-card)] border border-border bg-bg-elevated px-4 lg:grid lg:auto-rows-fr lg:grid-cols-2 lg:gap-3 lg:border-0 lg:bg-transparent lg:px-0 [&>li[data-highlight]]:-mx-4 [&>li[data-highlight]]:bg-brand-soft [&>li[data-highlight]]:px-4 lg:[&>li]:flex lg:[&>li]:flex-col lg:[&>li]:justify-center lg:[&>li]:rounded-[var(--radius-card)] lg:[&>li]:border lg:[&>li]:border-border lg:[&>li]:px-4 lg:[&>li:not([data-highlight])]:bg-bg-elevated lg:[&>li:last-child]:border-b-[1px] lg:[&>li[data-highlight]]:mx-0 lg:[&>li[data-highlight]]:border-2 lg:[&>li[data-highlight]]:border-brand">
        {members.map((member) => {
          const isPlayer = member.role === CampaignRole.PLAYER;
          const active = characters.find((c) => c.userId === member.userId && c.status === "ACTIVE") ?? null;
          const characterProps = {
            campaignId: id,
            campaignName: campaign.name,
            player: { userId: member.userId, name: member.name },
            isOwn: member.userId === session.user.id,
            unassigned: unassigned.get(pairKey(id, member.userId)) ?? { critical: 0, fumble: 0 },
          };
          return (
            <CompactRow
              key={member.userId}
              highlight={!isPlayer}
              // On the tinted DM row the avatar takes the card colour, or it would melt into the tint.
              leading={<Avatar name={member.name} size="md" className={isPlayer ? "" : "bg-bg-elevated!"} />}
              title={
                <CharacterName
                  context="organisation"
                  playerName={member.name}
                  character={active}
                  isDm={!isPlayer}
                />
              }
              subtitle={t(`campaigns.role.${member.role}`)}
              tags={
                !canManage && isPlayer && member.alwaysOptional ? (
                  <span className="text-label font-bold uppercase text-ink-muted">
                    {t("campaigns.players.alwaysOptional")}
                  </span>
                ) : null
              }
              action={
                canManage ? (
                  <PlayerMenu campaignId={id} campaignName={campaign.name} userId={member.userId} name={member.name} />
                ) : null
              }
              below={
                canManage && isPlayer ? (
                  <div className="flex flex-col gap-1 pl-12">
                    <div className="flex flex-wrap gap-x-4">
                      {active ? (
                        <>
                          <CharacterButton
                            {...characterProps}
                            mode="edit"
                            character={active}
                            label={t("characters.editShort")}
                            ariaLabel={`${t("characters.edit")}: ${member.name}`}
                            variant="link"
                          />
                          <CharacterButton
                            {...characterProps}
                            mode="change"
                            character={active}
                            label={t("characters.changeShort")}
                            ariaLabel={`${t("characters.change")}: ${member.name}`}
                            variant="link"
                          />
                        </>
                      ) : (
                        <CharacterButton
                          {...characterProps}
                          mode="create"
                          label={t("characters.add")}
                          ariaLabel={`${t("characters.add")}: ${member.name}`}
                          variant="link"
                        />
                      )}
                    </div>
                    <AlwaysOptionalToggle
                      campaignId={id}
                      userId={member.userId}
                      alwaysOptional={member.alwaysOptional}
                    />
                  </div>
                ) : null
              }
            />
          );
        })}
      </ul>

      {canManage ? (
        <div className="lg:mx-auto lg:max-w-md">
          <AddPlayerPicker campaignId={id} candidates={assignableUsers} />
        </div>
      ) : null}
    </div>
  );
}
