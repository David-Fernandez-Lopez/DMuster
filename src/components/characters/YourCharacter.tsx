import type { TFunction } from "i18next";

import CharacterButton from "./CharacterButton";
import type { CharacterRow, UnassignedEntryCount } from "@/lib/characterService";
import Icon from "@/components/ui/Icon";

interface YourCharacterProps {
  campaignId: string;
  campaignName: string;
  viewer: { userId: string; name: string };
  /** The viewer's characters in this campaign, active first. */
  characters: CharacterRow[];
  unassigned: UnassignedEntryCount;
  /** The viewer's locale, for the "since" month. */
  locale: string;
  t: TFunction;
}

/**
 * "Your character" block of a campaign card, for a player (DMs have none):
 * the active character with its concept and since when, edit and change
 * actions, and the earlier characters folded away; or "No character yet" with
 * the add action. Lives on the campaign card until the campaign's summary tab
 * exists (RW-16).
 *
 * @param {YourCharacterProps} props
 * @returns {JSX.Element}
 */
export default function YourCharacter({
  campaignId,
  campaignName,
  viewer,
  characters,
  unassigned,
  locale,
  t,
}: YourCharacterProps) {
  const active = characters.find((c) => c.status === "ACTIVE") ?? null;
  const previous = characters.filter((c) => c.status !== "ACTIVE");
  const common = { campaignId, campaignName, player: viewer, isOwn: true, unassigned };
  const since = active
    ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(active.startedAt))
    : null;

  return (
    <section className="mt-3 rounded-[var(--radius-control)] border border-border p-3" aria-label={t("characters.yourCharacter")}>
      <p className="text-label uppercase text-ink-muted">{t("characters.yourCharacter")}</p>

      {active ? (
        <>
          <p className="mt-1 font-display text-card font-semibold text-ink">{active.name}</p>
          <p className="text-ui text-ink-muted">
            {[active.concept, t("characters.since", { date: since })].filter(Boolean).join(" · ")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <CharacterButton {...common} mode="edit" character={active} label={t("characters.edit")} />
            <CharacterButton {...common} mode="change" character={active} label={t("characters.change")} />
          </div>
        </>
      ) : (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-ui text-ink-muted">{t("characters.none")}</p>
          <CharacterButton {...common} mode="create" label={t("characters.add")} />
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
                {c.epitaph ? <span className="block italic text-ink-muted">{t("characters.epitaphQuote", { text: c.epitaph })}</span> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
