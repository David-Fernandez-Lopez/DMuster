import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import AddPlayerPicker from "@/components/campaigns/AddPlayerPicker";
import AlwaysOptionalToggle from "@/components/campaigns/AlwaysOptionalToggle";
import CampaignBadge from "@/components/campaigns/CampaignBadge";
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
import Icon from "@/components/ui/Icon";

type CampaignPlayersPageProps = { params: Promise<{ id: string }> };

/**
 * Campaign players management page. Restricted to a DM of the campaign:
 * non-members (and unknown ids) get the not-found page, and members who are
 * only players are redirected to the list. This mirrors the API guard as
 * defense-in-depth — the mutations still return 403/404 regardless.
 *
 * Lists the current members with their role and a remove control — players
 * also get the "Siempre opcional" switch (roadmap #25.2) — and offers a picker
 * of registered users not yet in the campaign. Each player shows their active
 * character under their name (organisation screens put the player first), and
 * the DM can create, edit or change it; DMs have no character (RW-04). Reads go straight through the
 * service layer; mutations go through the API.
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
  if (campaign.role !== CampaignRole.DM) {
    redirect("/campaigns");
  }

  const { t } = await getServerTranslation();
  const [members, assignableUsers, characters, unassigned] = await Promise.all([
    listCampaignMembers(id),
    listAssignableUsers(id),
    listCharacters(id),
    countUnassignedEntriesByPlayer({ campaignId: id }),
  ]);

  return (
    <main className="mx-auto w-full max-w-list flex-1 px-6 py-8">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-1 text-ui font-semibold text-brand hover:underline"
      >
        <Icon name="arrow-left" />
        {t("common.back")}
      </Link>

      <div className="mt-4 flex items-center gap-3">
        <CampaignBadge
          tag={campaign.tag}
          colorSlot={campaign.colorSlot}
          className="h-10 w-10 rounded-full text-ui"
        />
        <h1 className="min-w-0 flex-1 truncate font-display text-title font-semibold text-ground-ink">
          {campaign.name}
        </h1>
      </div>

      <h2 className="mt-6 mb-3 font-display text-section font-semibold text-ground-ink">
        {t("campaigns.players.title")}
      </h2>

      <ul className="flex flex-col gap-3">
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
          <li
            key={member.userId}
            className="flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-3"
          >
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-ui font-bold uppercase text-brand"
            >
              {member.name.charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{member.name}</p>
              <p className="text-help text-ink-muted">
                {t(`campaigns.role.${member.role}`)}
              </p>
              {isPlayer ? (
                <p className="truncate text-ui text-ink-muted">
                  {active
                    ? [active.name, active.concept].filter(Boolean).join(" · ")
                    : t("characters.noneOther")}
                </p>
              ) : null}
              {isPlayer ? (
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
              ) : null}
              {member.role === CampaignRole.PLAYER ? (
                <AlwaysOptionalToggle
                  campaignId={id}
                  userId={member.userId}
                  alwaysOptional={member.alwaysOptional}
                />
              ) : null}
            </div>
            <PlayerMenu campaignId={id} campaignName={campaign.name} userId={member.userId} name={member.name} />
          </li>
          );
        })}
      </ul>

      <AddPlayerPicker campaignId={id} candidates={assignableUsers} />
    </main>
  );
}
