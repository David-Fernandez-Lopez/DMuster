"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import DiceEventFormModal from "@/components/dice/DiceEventFormModal";
import DiceKindPill from "@/components/dice/DiceKindPill";
import Icon from "@/components/ui/Icon";
import type { DiceEventKind } from "@/generated/prisma/enums";
import type { DiceEventCampaignContext } from "@/lib/diceEventService";
import { skillLabel } from "@/lib/diceSkillLabel";
import type { SummarySkill, TableCardData } from "@/lib/rollsSummary";

interface TableCardsProps {
  campaign: DiceEventCampaignContext;
  cards: TableCardData[];
  viewerId: string;
  /** "YYYY-MM-DD" of today. */
  today: string;
}

/**
 * «La mesa» (RW-18): a card per member with their character over their name, their criticals and fumbles, and what smiles on
 * and betrays them. Each count is a «+» button opening the log form with that player and kind (not on an archived campaign).
 *
 * @param {TableCardsProps} props
 * @returns {JSX.Element}
 */
export default function TableCards({ campaign, cards, viewerId, today }: TableCardsProps) {
  const { t, i18n } = useTranslation();
  const [adding, setAdding] = useState<{ userId: string; kind: DiceEventKind } | null>(null);
  const name = (skill: SummarySkill | null) =>
    skill ? skillLabel(skill.skill, skill.detail, i18n.language) : t("diceEvents.table.nothingYet");

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => {
          const heading = card.characterName ?? card.name;
          const under = card.characterName ? card.name : t(card.isDm ? "characters.npc" : "characters.noneOther");
          return (
            <li key={card.userId} className="min-w-0 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-2 sm:p-3">
              <p className="truncate font-display text-card font-semibold text-ink">{heading}</p>
              <p className="truncate text-help text-ink-muted">{under}</p>
              {/* Always side by side: two equal columns, whatever the numbers inside. */}
              <div className="mt-2 grid grid-cols-2 gap-1">
                {(["CRITICAL", "FUMBLE"] as const).map((kind) => {
                  const count = kind === "CRITICAL" ? card.critical : card.fumble;
                  const kindName = t(`diceEvents.kind.${kind}`);
                  return campaign.archived ? (
                    <DiceKindPill key={kind} kind={kind} className="min-w-0 justify-center !px-1">
                      <span className="sr-only">{kindName}: </span>
                      {count}
                    </DiceKindPill>
                  ) : (
                    <DiceKindPill
                      key={kind}
                      kind={kind}
                      className="min-w-0 justify-center !gap-0.5 !px-0 tabular-nums"
                      onClick={() => setAdding({ userId: card.userId, kind })}
                      aria-label={t("diceEvents.table.addFor", { count, kind: kindName.toLowerCase(), name: heading })}
                    >
                      {count}
                      <Icon name="plus" className="h-3 w-3 shrink-0" />
                    </DiceKindPill>
                  );
                })}
              </div>
              <dl className="mt-2 text-help">
                {(
                  [
                    ["smiles", card.smiles],
                    ["betrays", card.betrays],
                  ] as const
                ).map(([key, skill]) => (
                  <div key={key} className="break-words">
                    <dt className="inline text-ink-muted">{t(`diceEvents.table.${key}`)}: </dt>
                    <dd className="inline font-semibold text-ink">{name(skill)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
      {adding ? (
        <DiceEventFormModal
          campaign={campaign}
          viewerId={viewerId}
          today={today}
          initialUserId={adding.userId}
          initialKind={adding.kind}
          onClose={() => setAdding(null)}
        />
      ) : null}
    </>
  );
}
