import type { TFunction } from "i18next";
import Link from "next/link";

import ArchivedSeal from "@/components/ui/ArchivedSeal";
import CampaignBadge from "@/components/ui/CampaignBadge";
import { CampaignRole } from "@/generated/prisma/enums";
import { cardSubtitle, nextLine } from "@/lib/campaignCard";
import type { CampaignCardData } from "@/lib/campaignListService";

import CampaignMenu from "./CampaignMenu";

interface CampaignCardProps {
  campaign: CampaignCardData;
  /** Id of the signed-in user, so a player can leave the campaign. */
  viewerId: string;
  /** Today, "YYYY-MM-DD", for «Hoy». */
  today: string;
  locale: string;
  /** Server-side translation function from `getServerTranslation`. */
  t: TFunction;
}

/**
 * One campaign of «Mis campañas» (RW-24): badge, name, a line about the table and a line about the next game, the same for
 * every campaign. The whole card opens the campaign (the name's link stretches over it); the only other control is the ⋯,
 * which sits above that link. An archived one is dashed, says how many games it had and wears its stamp instead of a menu.
 *
 * @param {CampaignCardProps} props
 * @returns {JSX.Element}
 */
export default function CampaignCard({ campaign, viewerId, today, locale, t }: CampaignCardProps) {
  const isDm = campaign.role === CampaignRole.DM;
  const archived = campaign.archivedAt !== null;

  return (
    <li
      data-campaign={campaign.id}
      data-fairy-perch={`campaign-${campaign.id}`}
      className={`relative flex items-start gap-3 rounded-[var(--radius-card)] border border-border p-4 focus-within:border-brand hover:border-brand ${
        archived ? "border-dashed" : "bg-bg-elevated"
      }`}
    >
      <CampaignBadge tag={campaign.tag} colorSlot={campaign.colorSlot} shape="circle" />
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-card font-bold text-ink">
          <Link
            href={`/campaigns/${campaign.id}`}
            className="after:absolute after:inset-0 after:rounded-[var(--radius-card)] focus-visible:outline-2 focus-visible:outline-brand"
          >
            {campaign.name}
          </Link>
        </h3>
        {archived ? (
          <p className="text-help text-ink-muted">
            {[campaign.systemName, t("campaigns.card.played", { count: campaign.played })].filter(Boolean).join(" · ")}
          </p>
        ) : (
          <>
            <p className="text-help text-ink-muted">{cardSubtitle({ ...campaign, isDm }, t)}</p>
            <p className={`mt-1 text-help font-semibold ${campaign.next.kind === "session" ? "text-brand" : "text-ink-muted"}`}>
              {nextLine(campaign.next, today, locale, t)}
            </p>
          </>
        )}
      </div>
      {archived ? (
        <ArchivedSeal variant="stamp" label={t("campaigns.archivedBadge")} year={campaign.archivedAt!.getUTCFullYear()} />
      ) : (
        <CampaignMenu
          campaignId={campaign.id}
          campaignName={campaign.name}
          isDm={isDm}
          viewerId={viewerId}
          className="relative z-[1] shrink-0"
        />
      )}
    </li>
  );
}
