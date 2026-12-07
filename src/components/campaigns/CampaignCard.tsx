import type { TFunction } from "i18next";

import { CampaignRole } from "@/generated/prisma/enums";
import type { CampaignWithRole } from "@/lib/campaignService";

import YourCharacter from "@/components/characters/YourCharacter";
import type { CharacterRow, UnassignedEntryCount } from "@/lib/characterService";

import CampaignBadge from "@/components/ui/CampaignBadge";
import CampaignMenu from "./CampaignMenu";
import Link from "next/link";
import ButtonLink from "@/components/ui/ButtonLink";

interface CampaignCardProps {
  campaign: CampaignWithRole;
  /** Id of the signed-in user, so a player can leave the campaign. */
  viewerId: string;
  /** Server-side translation function from `getServerTranslation`. */
  t: TFunction;
  /** The viewer's characters here, when they play this campaign; `null` for a DM. */
  character: {
    viewer: { userId: string; name: string };
    locale: string;
    characters: CharacterRow[];
    unassigned: UnassignedEntryCount;
  } | null;
}

/**
 * Single campaign row: tag chip, name, an optional description, and role-
 * dependent controls — edit/delete/players for a DM, and for everyone else the
 * way out. The member's role is conveyed by the enclosing section header, not
 * repeated here. Hiding the DM controls from non-DMs is the visible half of the
 * authorization (the API enforces it too). A player also sees their character
 * block (RW-04) while the campaign has no summary tab of its own.
 *
 * A DM gets no leave control here because they already have one: the players
 * screen lists every member, themselves included, with a remove button.
 *
 * @param {CampaignCardProps} props - The campaign, the viewer, and the server `t`.
 * @returns {JSX.Element} The campaign card.
 */
export default function CampaignCard({ campaign, viewerId, t, character }: CampaignCardProps) {
  const isDm = campaign.role === CampaignRole.DM;

  return (
    <li className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      <div className="flex items-center gap-3">
        <CampaignBadge tag={campaign.tag} colorSlot={campaign.colorSlot} shape="circle" />
        <Link
          href={`/campaigns/${campaign.id}`}
          className="flex min-h-[44px] min-w-0 flex-1 items-center font-bold text-ink hover:underline focus-visible:outline-2 focus-visible:outline-brand"
        >
          <span className="truncate">{campaign.name}</span>
        </Link>
        {campaign.archivedAt ? (
          <span className="shrink-0 rounded-full border border-brand px-2 text-label font-bold uppercase text-brand">
            {t("campaigns.archivedBadge")}
          </span>
        ) : null}
      </div>

      {campaign.description ? (
        <p className="mt-2 line-clamp-2 text-ui text-ink-muted">
          {campaign.description}
        </p>
      ) : null}

      {character && !campaign.archivedAt ? (
        <YourCharacter
          campaignId={campaign.id}
          campaignName={campaign.name}
          viewer={character.viewer}
          characters={character.characters}
          unassigned={character.unassigned}
          locale={character.locale}
          t={t}
        />
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ButtonLink variant="secondary" href={`/campaigns/${campaign.id}/rolls`}>
          {t("campaigns.actions.rolls")}
        </ButtonLink>
        {isDm ? (
          <>
            <ButtonLink variant="secondary" href={`/campaigns/${campaign.id}/players`}>
              {t("campaigns.actions.players")}
            </ButtonLink>
            <ButtonLink variant="secondary" href={`/campaigns/${campaign.id}/settings`}>
              {t("campaigns.tabs.settings")}
            </ButtonLink>
          </>
        ) : null}
        <CampaignMenu
          campaignId={campaign.id}
          campaignName={campaign.name}
          isDm={isDm}
          viewerId={viewerId}
        />
      </div>
    </li>
  );
}
