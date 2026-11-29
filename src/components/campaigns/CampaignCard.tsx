import type { TFunction } from "i18next";
import Link from "next/link";

import { CampaignRole } from "@/generated/prisma/enums";
import type { CampaignWithRole } from "@/lib/campaignService";

import YourCharacter from "@/components/characters/YourCharacter";
import type { CharacterRow, UnassignedEntryCount } from "@/lib/characterService";

import CampaignBadge from "./CampaignBadge";
import DeleteCampaignButton from "./DeleteCampaignButton";
import LeaveCampaignButton from "./LeaveCampaignButton";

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
        <CampaignBadge
          tag={campaign.tag}
          colorSlot={campaign.colorSlot}
          className="h-10 w-10 rounded-full text-sm"
        />
        <p className="min-w-0 flex-1 truncate font-bold text-ink">
          {campaign.name}
        </p>
        {campaign.archivedAt ? (
          <span className="shrink-0 rounded-full border border-brand px-2 text-[10px] font-bold uppercase text-brand">
            {t("campaigns.archivedBadge")}
          </span>
        ) : null}
      </div>

      {campaign.description ? (
        <p className="mt-2 line-clamp-2 text-sm text-ink-muted">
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
        <Link
          href={`/campaigns/${campaign.id}/rolls`}
          className="btn btn-secondary min-h-[44px] px-3 text-sm font-semibold"
        >
          {t("campaigns.actions.rolls")}
        </Link>
        {isDm ? (
          <>
            <Link
              href={`/campaigns/${campaign.id}/players`}
              className="btn btn-secondary min-h-[44px] px-3 text-sm font-semibold"
            >
              {t("campaigns.actions.players")}
            </Link>
            <Link
              href={`/campaigns/${campaign.id}/edit`}
              className="btn btn-secondary min-h-[44px] px-3 text-sm font-semibold"
            >
              {t("campaigns.actions.edit")}
            </Link>
            <DeleteCampaignButton campaignId={campaign.id} />
          </>
        ) : (
          <LeaveCampaignButton campaignId={campaign.id} userId={viewerId} />
        )}
      </div>
    </li>
  );
}
