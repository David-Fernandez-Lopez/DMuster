import { redirect } from "next/navigation";

import CampaignCard from "@/components/campaigns/CampaignCard";
import CampaignSection from "@/components/campaigns/CampaignSection";
import ButtonLink from "@/components/ui/ButtonLink";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icon";
import WoodHeader from "@/components/ui/WoodHeader";
import { CampaignRole } from "@/generated/prisma/enums";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { listCampaignCards, type CampaignCardData } from "@/lib/campaignListService";

/**
 * «Mis campañas» (RW-24): the campaigns the viewer runs, then the ones they play, each as a grid of cards, and the archived
 * ones folded at the end. «Nueva campaña» is the main action: under the header on a phone, inside it from `md`. Reads
 * through the service layer; mutations go through the API.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function CampaignsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { t, i18n } = await getServerTranslation();
  const { today, cards } = await listCampaignCards(session.user.id);
  const live = cards.filter((card) => card.archivedAt === null);
  const groups: { key: string; cards: CampaignCardData[]; foldable?: boolean }[] = [
    { key: "dm", cards: live.filter((card) => card.role === CampaignRole.DM) },
    { key: "player", cards: live.filter((card) => card.role === CampaignRole.PLAYER) },
    { key: "archived", cards: cards.filter((card) => card.archivedAt !== null), foldable: true },
  ];

  const newCampaign = (className: string) => (
    <ButtonLink variant="primary" href="/campaigns/new" className={className}>
      <Icon name="plus" className="h-4 w-4" />
      {t("campaigns.new")}
    </ButtonLink>
  );

  return (
    <main className="mx-auto w-full max-w-wide flex-1 px-4 py-6">
      <div className="relative">
        <WoodHeader as="h1" wrap rune="gebo" title={t("campaigns.title")} className="rounded-[var(--radius-card)]" />
        {cards.length > 0 ? newCampaign("mt-3 w-full md:absolute md:top-1/2 md:right-16 md:mt-0 md:w-auto md:-translate-y-1/2") : null}
      </div>

      {cards.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            illustration="scroll"
            title={t("campaigns.empty")}
            text={t("campaigns.emptyHint")}
            action={{ label: t("campaigns.new"), href: "/campaigns/new" }}
          />
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          {groups
            .filter((group) => group.cards.length > 0)
            .map((group) => (
              <CampaignSection
                key={group.key}
                title={t(`campaigns.groups.${group.key}`)}
                count={group.cards.length}
                foldable={group.foldable}
              >
                {group.cards.map((card) => (
                  <CampaignCard
                    key={card.id}
                    campaign={card}
                    viewerId={session.user.id}
                    today={today}
                    locale={i18n.language}
                    t={t}
                  />
                ))}
              </CampaignSection>
            ))}
        </div>
      )}
    </main>
  );
}
