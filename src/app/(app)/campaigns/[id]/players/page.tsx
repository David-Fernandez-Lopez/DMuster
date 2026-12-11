import { notFound, redirect } from "next/navigation";

import AttendanceSelect from "@/components/campaigns/AttendanceSelect";
import InvitePlayers from "@/components/campaigns/InvitePlayers";
import InvitationList from "@/components/invitations/InvitationList";
import PlayerMenu from "@/components/campaigns/PlayerMenu";
import RequirementsCard from "@/components/campaigns/RequirementsCard";
import { CampaignRole } from "@/generated/prisma/enums";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import {
  listAssignableUsers,
  listCampaignMembers,
} from "@/lib/campaignPlayerService";
import { getCampaignRequirements } from "@/lib/campaignRequirementsService";
import { getCampaignForUser } from "@/lib/campaignService";
import { listCampaignInvitations } from "@/lib/invitationService";
import { countUnassignedEntriesByPlayer, listCharacters, pairKey } from "@/lib/characterService";
import Avatar from "@/components/ui/Avatar";
import CharacterName from "@/components/ui/CharacterName";
import CompactRow from "@/components/ui/CompactRow";

type CampaignPlayersPageProps = {
  params: Promise<{ id: string }>;
  /** `?invite=1` opens the invite panel (a just-created campaign, RW-19). */
  searchParams: Promise<{ invite?: string }>;
};

/**
 * The campaign's Jugadores tab (RW-15, RW-17). Any member may open it; non-members (and unknown ids) get the not-found page.
 *
 * «Próxima partida» says who is needed; «En la mesa» lists the members with their active character (organisation screens put
 * the player first; DMs have none, RW-04). A DM of a live campaign also gets the minimum, each player's attendance selector,
 * the ⋯ menu (character, role, remove; not on their own row), the campaign's «Invitaciones» (RW-33: pending, resend, cancel, who joined) and «Invitar a la mesa», the main action. For everyone else, and
 * for everyone in an archived campaign (which has no next session), it is read-only. The API guards the mutations regardless.
 *
 * @param {CampaignPlayersPageProps} props - Route props with the async `params`.
 * @returns {Promise<JSX.Element>}
 */
export default async function CampaignPlayersPage({
  params,
  searchParams,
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
  const archived = campaign.archivedAt !== null;
  const [members, assignableUsers, characters, unassigned, requirements, invitationList] = await Promise.all([
    listCampaignMembers(id),
    canManage ? listAssignableUsers(id) : Promise.resolve([]),
    listCharacters(id),
    countUnassignedEntriesByPlayer({ campaignId: id }),
    archived ? Promise.resolve(null) : getCampaignRequirements(id),
    canManage ? listCampaignInvitations(id, session.user.id) : Promise.resolve(null),
  ]);
  const label = (text: string) => <span className="text-label font-bold uppercase text-ink-muted">{text}</span>;

  return (
    <div className="flex flex-col gap-4" data-tab-content>
      {requirements ? (
        <RequirementsCard
          campaignId={id}
          canManage={canManage}
          players={requirements.players}
          minPlayers={requirements.minPlayers}
          requirementsWindow={requirements.window}
        />
      ) : null}

      <h2 className="text-label font-bold uppercase text-ground-ink">
        {t("campaigns.players.tableCount", { total: members.length })}
      </h2>

      {/*
        One list card on a phone; from `lg` each person gets their own card, two to a row and all the same height. A DM's
        stands out (brand tint and, as a card, a thicker brand edge) on top of the word «Máster».
      */}
      <ul data-table-list className="-mt-2 rounded-[var(--radius-card)] border border-border bg-bg-elevated px-4 lg:grid lg:auto-rows-fr lg:grid-cols-2 lg:gap-3 lg:border-0 lg:bg-transparent lg:px-0 [&>li[data-highlight]]:-mx-4 [&>li[data-highlight]]:bg-brand-soft [&>li[data-highlight]]:px-4 lg:[&>li]:flex lg:[&>li]:flex-col lg:[&>li]:justify-center lg:[&>li]:rounded-[var(--radius-card)] lg:[&>li]:border lg:[&>li]:border-border lg:[&>li]:px-4 lg:[&>li:not([data-highlight])]:bg-bg-elevated lg:[&>li:last-child]:border-b-[1px] lg:[&>li[data-highlight]]:mx-0 lg:[&>li[data-highlight]]:border-2 lg:[&>li[data-highlight]]:border-brand">
        {/* DMs first, then by name (the list already comes by name). */}
        {[...members]
          .sort((a, b) => Number(b.role === CampaignRole.DM) - Number(a.role === CampaignRole.DM))
          .map((member) => {
          const isPlayer = member.role === CampaignRole.PLAYER;
          const active = characters.find((c) => c.userId === member.userId && c.status === "ACTIVE") ?? null;
          const attendance = requirements?.players.find((p) => p.userId === member.userId)?.attendance;
          return (
            <CompactRow
              key={member.userId}
              highlight={!isPlayer}
              // On the tinted DM row the avatar takes the card colour, or it would melt into the tint.
              leading={<Avatar name={member.name} initials={member.initials} size="md" className={isPlayer ? "" : "bg-bg-elevated!"} />}
              title={
                <CharacterName context="organisation" playerName={member.name} character={active} isDm={!isPlayer} />
              }
              tags={
                !isPlayer
                  ? <span className="text-label font-bold uppercase text-ink">{t("campaigns.role.DM")}</span>
                  : !canManage && attendance && attendance !== "REQUIRED"
                    ? label(t(`campaigns.players.attendance.${attendance}`))
                    : null
              }
              action={
                canManage && member.userId !== session.user.id ? (
                  <PlayerMenu
                    campaignId={id}
                    campaignName={campaign.name}
                    userId={member.userId}
                    name={member.name}
                    isDm={!isPlayer}
                    character={active}
                    unassigned={unassigned.get(pairKey(id, member.userId)) ?? { critical: 0, fumble: 0 }}
                  />
                ) : null
              }
              below={
                canManage && isPlayer && attendance ? (
                  <div className="pl-12">
                    <AttendanceSelect campaignId={id} userId={member.userId} name={member.name} value={attendance} />
                  </div>
                ) : null
              }
            />
          );
        })}
      </ul>

      {invitationList?.ok ? (
        <section
          aria-labelledby="campaign-invitations"
          className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4"
        >
          <h2 id="campaign-invitations" className="font-display text-section font-semibold text-ink">
            {t("invitations.title")}
          </h2>
          <InvitationList invitations={invitationList.invitations} showCampaign={false} />
        </section>
      ) : null}

      {canManage ? (
        <div className="lg:mx-auto lg:w-full lg:max-w-md">
          <InvitePlayers campaignId={id} candidates={assignableUsers} initialOpen={(await searchParams).invite === "1"} />
        </div>
      ) : null}
    </div>
  );
}
