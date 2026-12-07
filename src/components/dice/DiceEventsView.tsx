import Link from "next/link";

import ArcsButton from "@/components/dice/ArcsButton";
import NewDiceEventButton from "@/components/dice/NewDiceEventButton";
import RollFilters from "@/components/dice/RollFilters";
import RollList from "@/components/dice/RollList";
import TableCards from "@/components/dice/TableCards";
import ButtonLink from "@/components/ui/ButtonLink";
import CampaignBadge from "@/components/ui/CampaignBadge";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icon";
import { getServerTranslation } from "@/i18n/server";
import { listCampaignArcs } from "@/lib/campaignArcService";
import { listAllDiceEvents, listDiceEventContext, listDiceEvents } from "@/lib/diceEventService";
import { buildTableSummary, suggestedSkills } from "@/lib/rollsSummary";
import { todayIso } from "@/lib/today";
import { diceEventFilterSchema } from "@/lib/validation/diceEvent";

type RawSearchParams = Record<string, string | string[] | undefined>;

interface DiceEventsViewProps {
  /** Id of the signed-in user. */
  viewerId: string;
  /** The page's `searchParams`, as Next hands them over. */
  searchParams: RawSearchParams;
  /** Path of the page, to build the links that keep the filters. */
  basePath: string;
  /** When set, only this campaign's entries are shown and its select is hidden. */
  scopedCampaignId?: string;
}

/**
 * The critical and fumble log (RW-18), shared by `/rolls` and a campaign's tab (which scopes it): «La mesa», a card per
 * member of each campaign with what the retired or fallen characters left under it, and then the rolls, filtered (the filters
 * live in the URL) and paged, newest first. «Anotar» is the main action; DMs also manage the arcs from here. An archived
 * campaign is read-only. Reads straight through the service layer; every mutation goes through the API from the client.
 *
 * @param {DiceEventsViewProps} props
 * @returns {Promise<JSX.Element>}
 */
export default async function DiceEventsView({
  viewerId,
  searchParams,
  basePath,
  scopedCampaignId,
}: DiceEventsViewProps) {
  const { t } = await getServerTranslation();

  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const filters = diceEventFilterSchema.parse({
    campaignId: scopedCampaignId ?? first(searchParams.campaignId) ?? undefined,
    userId: first(searchParams.userId) || undefined,
    kind: first(searchParams.kind) || undefined,
    arcId: first(searchParams.arcId) || undefined,
    characterId: first(searchParams.characterId) || undefined,
    page: first(searchParams.page),
    pageSize: first(searchParams.pageSize),
  });

  const context = await listDiceEventContext(viewerId);
  const inScope = filters.campaignId ? context.filter((c) => c.id === filters.campaignId) : context;
  if (context.length === 0) {
    return <p className="mt-6 text-ink-muted">{t("diceEvents.noCampaigns")}</p>;
  }

  // Everything in scope, for «La mesa» and the suggestions; one page of the filtered set for the list.
  const [all, page] = await Promise.all([
    listAllDiceEvents(viewerId, { campaignId: filters.campaignId, page: 1, pageSize: filters.pageSize }),
    listDiceEvents(viewerId, filters),
  ]);
  const campaigns = context.map((campaign) => ({
    ...campaign,
    suggested: suggestedSkills(all.filter((row) => row.campaignId === campaign.id)),
  }));

  const today = todayIso();
  // An archived campaign takes no new entries (RW-15).
  const loggable = campaigns.filter((c) => inScope.some((s) => s.id === c.id) && !c.archived);
  // On the global page an archived campaign only shows its table while it has rolls to show.
  const tables = campaigns.filter(
    (c) =>
      inScope.some((s) => s.id === c.id) &&
      (scopedCampaignId || filters.campaignId || !c.archived || all.some((row) => row.campaignId === c.id)),
  );
  const arcs = new Map(
    await Promise.all(
      tables.filter((c) => c.viewerIsDm && !c.archived).map(async (c) => [c.id, await listCampaignArcs(c.id)] as const),
    ),
  );

  const arc = context.flatMap((c) => c.arcs).find((a) => a.id === filters.arcId);
  const chips = [
    !scopedCampaignId && filters.campaignId
      ? { key: "campaignId", label: context.find((c) => c.id === filters.campaignId)?.name }
      : null,
    filters.userId
      ? { key: "userId", label: context.flatMap((c) => c.members).find((m) => m.userId === filters.userId)?.name }
      : null,
    filters.characterId
      ? { key: "characterId", label: all.find((row) => row.character?.id === filters.characterId)?.character?.name }
      : null,
    filters.kind ? { key: "kind", label: t(`diceEvents.kind.${filters.kind}`) } : null,
    arc
      ? {
          key: "arcId",
          label: arc.name
            ? t("diceEvents.arcLabelNamed", { number: arc.number, name: arc.name })
            : t("diceEvents.arcLabel", { number: arc.number }),
        }
      : null,
  ].flatMap((chip) => (chip ? [{ key: chip.key, label: chip.label ?? t("diceEvents.filters.unknown") }] : []));

  /** Builds a link to this page keeping the active filters, with some changed. */
  function href(changes: { page?: number; characterId?: string; campaignId?: string }): string {
    const query = new URLSearchParams();
    const next = { ...filters, ...changes, page: changes.page };
    for (const key of ["campaignId", "userId", "kind", "arcId", "characterId"] as const) {
      if (next[key] && !(key === "campaignId" && scopedCampaignId)) query.set(key, next[key]);
    }
    if (next.page && next.page > 1) query.set("page", String(next.page));
    const qs = query.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const pages = Math.max(1, Math.ceil(page.total / page.pageSize));
  const addButton =
    loggable.length > 0 ? <NewDiceEventButton campaigns={loggable} viewerId={viewerId} today={today} main /> : null;

  return (
    // The bottom room keeps the floating button off the last row on a phone.
    <div className="flex flex-col gap-6 max-md:pb-20 [&:not(:first-child)]:mt-4">
      {/* In a campaign «Anotar» sits with the table's heading; the global page, with several tables, has it on top. */}
      {scopedCampaignId ? null : <div className="flex justify-end">{addButton}</div>}

      {tables.map((campaign) => {
        const rows = all.filter(
          (row) => row.campaignId === campaign.id && (!filters.arcId || row.arc?.id === filters.arcId),
        );
        const { cards, closed } = buildTableSummary(rows, campaign.members);
        const managedArcs = arcs.get(campaign.id);
        return (
          <section key={campaign.id} aria-label={campaign.name} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex min-w-0 items-center gap-2 font-display text-section font-semibold text-ground-ink">
                {scopedCampaignId ? (
                  t("diceEvents.table.title")
                ) : (
                  <>
                    <CampaignBadge tag={campaign.tag} colorSlot={campaign.colorSlot} />
                    <span className="truncate">{campaign.name}</span>
                  </>
                )}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {managedArcs ? (
                  <ArcsButton campaignId={campaign.id} campaignName={campaign.name} arcs={managedArcs} />
                ) : null}
                {scopedCampaignId ? addButton : null}
              </div>
            </div>
            <TableCards campaign={campaign} cards={cards} viewerId={viewerId} today={today} />
            {closed.map((character) => (
              <p key={character.characterId} className="flex flex-wrap items-center gap-x-2 text-ui text-ground-ink">
                <Icon name={character.status === "FALLEN" ? "fallen" : "retired"} className="h-4 w-4 shrink-0" />
                {t(`diceEvents.table.left.${character.status}`, {
                  name: character.name,
                  player: character.playerName,
                  criticals: t("characters.criticals", { count: character.critical }),
                  fumbles: t("characters.fumbles", { count: character.fumble }),
                })}
                <Link
                  href={href({ campaignId: campaign.id, characterId: character.characterId })}
                  className="inline-flex min-h-[44px] items-center font-bold underline"
                >
                  {t("diceEvents.table.see")}
                </Link>
              </p>
            ))}
          </section>
        );
      })}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-section font-semibold text-ground-ink">{t("diceEvents.rolls")}</h2>
        <RollFilters campaigns={context} scopedCampaignId={scopedCampaignId} chips={chips} />
        {page.total === 0 ? (
          <EmptyState
            illustration="dice"
            title={chips.length > 0 ? t("diceEvents.emptyFilteredTitle") : t("diceEvents.emptyTitle")}
            text={chips.length > 0 ? t("diceEvents.emptyFilteredText") : t("diceEvents.emptyText")}
          >
            {chips.length > 0 ? (
              <ButtonLink variant="secondary" href={basePath}>
                {t("diceEvents.filters.clear")}
              </ButtonLink>
            ) : null}
          </EmptyState>
        ) : (
          <>
            <p className="text-ui text-ground-ink">{t("diceEvents.total", { count: page.total })}</p>
            <RollList
              rows={page.items}
              campaigns={campaigns}
              showCampaign={!scopedCampaignId}
              viewerId={viewerId}
              today={today}
            />
          </>
        )}

        {pages > 1 ? (
          <nav className="flex items-center justify-between gap-3" aria-label={t("diceEvents.rolls")}>
            {page.page > 1 ? (
              <ButtonLink variant="secondary" href={href({ page: page.page - 1 })}>
                <Icon name="arrow-left" />
                {t("diceEvents.pagination.previous")}
              </ButtonLink>
            ) : (
              <span />
            )}
            <span className="text-ui text-ground-ink">{t("diceEvents.pagination.page", { page: page.page, pages })}</span>
            {page.page < pages ? (
              <ButtonLink variant="secondary" href={href({ page: page.page + 1 })}>
                {t("diceEvents.pagination.next")}
                <Icon name="arrow-right" />
              </ButtonLink>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
      </section>
    </div>
  );
}
