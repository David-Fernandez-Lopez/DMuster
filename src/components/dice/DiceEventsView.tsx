import Link from "next/link";

import RollFilters from "@/components/dice/RollFilters";
import RollList from "@/components/dice/RollList";
import TableCards from "@/components/dice/TableCards";
import ButtonLink from "@/components/ui/ButtonLink";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icon";
import { getServerTranslation } from "@/i18n/server";
import { listAllDiceEvents, listDiceEventContext, listDiceEvents } from "@/lib/diceEventService";
import { buildTableSummary, suggestedSkills } from "@/lib/rollsSummary";
import { todayIso } from "@/lib/today";
import { diceEventFilterSchema } from "@/lib/validation/diceEvent";

type RawSearchParams = Record<string, string | string[] | undefined>;

/** Rolls on each page of the list. */
const ROLLS_PAGE_SIZE = 10;

interface DiceEventsViewProps {
  /** Id of the signed-in user. */
  viewerId: string;
  /** The page's `searchParams`, as Next hands them over. */
  searchParams: RawSearchParams;
  /** The campaign whose log this is; the viewer is a member (the page checks it). */
  campaignId: string;
}

/**
 * A campaign's critical and fumble log (RW-18): «La mesa», a card per member with what the retired or fallen characters left
 * under it, and then the rolls, filtered (the filters live in the URL) and paged, newest first. Rolls are logged from the cards. An
 * archived campaign is read-only. Reads straight through the service layer; every mutation goes through the API from the client.
 *
 * @param {DiceEventsViewProps} props
 * @returns {Promise<JSX.Element | null>}
 */
export default async function DiceEventsView({ viewerId, searchParams, campaignId }: DiceEventsViewProps) {
  const { t } = await getServerTranslation();
  const basePath = `/campaigns/${campaignId}/rolls`;

  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const filters = diceEventFilterSchema.parse({
    campaignId,
    userId: first(searchParams.userId) || undefined,
    kind: first(searchParams.kind) || undefined,
    arcId: first(searchParams.arcId) || undefined,
    characterId: first(searchParams.characterId) || undefined,
    page: first(searchParams.page),
    pageSize: ROLLS_PAGE_SIZE,
  });

  // The whole log, for «La mesa» and the suggestions; one page of the filtered set for the list.
  const [context, all, page] = await Promise.all([
    listDiceEventContext(viewerId),
    listAllDiceEvents(viewerId, { campaignId, page: 1, pageSize: filters.pageSize }),
    listDiceEvents(viewerId, filters),
  ]);
  const found = context.find((c) => c.id === campaignId);
  if (!found) {
    return null;
  }
  const campaign = { ...found, suggested: suggestedSkills(all) };
  const today = todayIso();

  const active = [filters.userId, filters.kind, filters.arcId].filter(Boolean).length;
  const character = filters.characterId
    ? (all.find((row) => row.character?.id === filters.characterId)?.character?.name ?? t("diceEvents.filters.unknown"))
    : null;
  const filtered = active > 0 || character !== null;

  /** Builds a link to this page keeping the active filters, with some changed. */
  function href(changes: { page?: number; characterId?: string }): string {
    const query = new URLSearchParams();
    const next = { ...filters, ...changes, page: changes.page };
    for (const key of ["userId", "kind", "arcId", "characterId"] as const) {
      if (next[key]) query.set(key, next[key]);
    }
    if (next.page && next.page > 1) query.set("page", String(next.page));
    const qs = query.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const { cards, closed } = buildTableSummary(
    all.filter((row) => !filters.arcId || row.arc?.id === filters.arcId),
    campaign.members,
  );

  const pages = Math.max(1, Math.ceil(page.total / page.pageSize));
  return (
    <div className="flex flex-col gap-6">
      <section aria-label={t("diceEvents.table.title")} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="font-display text-section font-semibold text-ground-ink">{t("diceEvents.table.title")}</h2>
          {/* The counts are the way to log (RW-18); an archived campaign takes no new entries (RW-15). */}
          {campaign.archived ? null : <p className="text-help text-ground-ink">{t("diceEvents.table.hint")}</p>}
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
              href={href({ characterId: character.characterId })}
              className="inline-flex min-h-[44px] items-center font-bold underline"
            >
              {t("diceEvents.table.see")}
            </Link>
          </p>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-section font-semibold text-ground-ink">{t("diceEvents.rolls")}</h2>
        <RollFilters campaign={campaign} active={active} character={character} />
        {page.total === 0 ? (
          <EmptyState
            illustration="dice"
            title={filtered ? t("diceEvents.emptyFilteredTitle") : t("diceEvents.emptyTitle")}
            text={filtered ? t("diceEvents.emptyFilteredText") : t("diceEvents.emptyText")}
          >
            {filtered ? (
              <ButtonLink variant="secondary" href={basePath}>
                {t("diceEvents.filters.clear")}
              </ButtonLink>
            ) : null}
          </EmptyState>
        ) : (
          <>
            <p className="text-ui text-ground-ink">{t("diceEvents.total", { count: page.total })}</p>
            <RollList rows={page.items} campaign={campaign} viewerId={viewerId} today={today} />
          </>
        )}

        {pages > 1 ? (
          <nav className="flex items-center justify-between gap-3" aria-label={t("diceEvents.rolls")}>
            {page.page > 1 ? (
              <ButtonLink variant="secondary" href={href({ page: page.page - 1 })} scroll={false}>
                <Icon name="arrow-left" />
                {t("diceEvents.pagination.previous")}
              </ButtonLink>
            ) : (
              <span />
            )}
            <span className="text-ui text-ground-ink">{t("diceEvents.pagination.page", { page: page.page, pages })}</span>
            {page.page < pages ? (
              <ButtonLink variant="secondary" href={href({ page: page.page + 1 })} scroll={false}>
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
