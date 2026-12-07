import CharacterButton from "./CharacterButton";
import CharacterMenu from "./CharacterMenu";
import DiceKindPill from "@/components/dice/DiceKindPill";
import Avatar from "@/components/ui/Avatar";
import Icon from "@/components/ui/Icon";
import type { CharacterRow, UnassignedEntryCount } from "@/lib/characterService";

interface CharacterCardProps {
  campaignId: string;
  campaignName: string;
  viewer: { userId: string; name: string };
  /** The viewer's characters in this campaign, active first. */
  characters: CharacterRow[];
  unassigned: UnassignedEntryCount;
  /** What the active character has rolled. */
  criticals: number;
  fumbles: number;
  /** An archived campaign: nothing can be changed. */
  readOnly: boolean;
  /** The viewer's locale, for the «since» month. */
  locale: string;
  t: (key: string, options?: Record<string, unknown>) => string;
}

/**
 * «Tu personaje» on a campaign's summary (RW-16), for a player (DMs have none): the active character with its concept and since
 * when, its criticals and fumbles, a ⋯ menu to edit it or change character, and the earlier ones folded away; or «Sin
 * personaje todavía» with the way to add one. Read-only in an archived campaign. None of its buttons is the page's main action.
 *
 * @param {CharacterCardProps} props
 * @returns {JSX.Element}
 */
export default function CharacterCard({
  campaignId,
  campaignName,
  viewer,
  characters,
  unassigned,
  criticals,
  fumbles,
  readOnly,
  locale,
  t,
}: CharacterCardProps) {
  const active = characters.find((c) => c.status === "ACTIVE") ?? null;
  const previous = characters.filter((c) => c.status !== "ACTIVE");
  const common = { campaignId, campaignName, player: viewer, isOwn: true, unassigned };
  const since = active
    ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(active.startedAt))
    : null;

  return (
    <section
      className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4"
      aria-label={t("characters.yourCharacter")}
    >
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <h2 className="text-label font-bold uppercase text-ink-muted">{t("characters.yourCharacter")}</h2>
        {active && !readOnly ? (
          <CharacterMenu
            campaignId={campaignId}
            campaignName={campaignName}
            player={viewer}
            character={active}
            unassigned={unassigned}
          />
        ) : null}
      </div>

      {active ? (
        <>
          <div className="flex items-center gap-3">
            <Avatar name={active.name} size="md" />
            <div className="min-w-0 flex-1">
              <p className="break-words font-display text-card font-semibold text-ink">{active.name}</p>
              <p className="text-ui text-ink-muted">
                {[active.concept, t("characters.since", { date: since })].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <DiceKindPill kind="CRITICAL">{t("characters.criticals", { count: criticals })}</DiceKindPill>
            <DiceKindPill kind="FUMBLE">{t("characters.fumbles", { count: fumbles })}</DiceKindPill>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-ui text-ink-muted">{t("characters.none")}</p>
          {readOnly ? null : <CharacterButton {...common} mode="create" label={t("characters.add")} />}
        </div>
      )}

      {previous.length > 0 ? (
        <details className="mt-2">
          <summary className="min-h-[44px] cursor-pointer py-2 text-ui font-semibold text-brand">
            {t("characters.previous", { count: previous.length })}
          </summary>
          <ul className="flex flex-col gap-1.5">
            {previous.map((c) => (
              <li key={c.id} className="text-ui text-ink">
                <span className="font-semibold">{c.name}</span>
                <span className="inline-flex items-center gap-1 text-ink-muted">
                  {" · "}
                  <Icon name={c.status === "FALLEN" ? "fallen" : "retired"} />
                  {t(`characters.status.${c.status}`)}
                </span>
                {c.epitaph ? (
                  <span className="block italic text-ink-muted">{t("characters.epitaphQuote", { text: c.epitaph })}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
