"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import DiceEventFormModal, { type DiceEventFormValues } from "@/components/dice/DiceEventFormModal";
import DiceEventItemActions from "@/components/dice/DiceEventItemActions";
import DiceKindPill from "@/components/dice/DiceKindPill";
import { useDeleteRoll } from "@/components/dice/useDeleteRoll";
import CampaignBadge from "@/components/ui/CampaignBadge";
import CharacterName from "@/components/ui/CharacterName";
import Menu from "@/components/ui/Menu";
import Panel from "@/components/ui/Panel";
import { useHiddenIds } from "@/components/ui/toast/ToastProvider";
import { toUtcDate } from "@/lib/date";
import type { DiceEventCampaignContext, DiceEventRow } from "@/lib/diceEventService";
import { skillLabel } from "@/lib/diceSkillLabel";

interface RollListProps {
  rows: DiceEventRow[];
  campaigns: DiceEventCampaignContext[];
  /** The log spans several campaigns: each roll names its own. */
  showCampaign: boolean;
  viewerId: string;
  /** "YYYY-MM-DD" of today. */
  today: string;
}

/** The columns of the wide layout: when · who · roll · arc · menu. */
const COLUMNS = "md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,14rem)_minmax(0,11rem)_2.75rem]";

/** An entry's current values, to prefill the edit form. */
const valuesOf = (row: DiceEventRow): DiceEventFormValues => ({
  id: row.id,
  campaignId: row.campaignId,
  userId: row.userId,
  kind: row.kind,
  skill: row.skill,
  detail: row.detail,
  date: row.date,
  time: row.time,
  arcId: row.arc?.id ?? null,
  sessionId: row.sessionId,
});

/**
 * The rolls, newest first (RW-18): a compact list on a phone (when · who · what) and a table from `md`, with the arc and a ⋯
 * to edit or delete. Pressing the roll opens its detail (type, who logged it, the imported text), with the same actions.
 *
 * @param {RollListProps} props
 * @returns {JSX.Element}
 */
export default function RollList({ rows, campaigns, showCampaign, viewerId, today }: RollListProps) {
  const { t, i18n } = useTranslation();
  const hidden = useHiddenIds();
  const deleteRoll = useDeleteRoll();
  const [open, setOpen] = useState<{ row: DiceEventRow; edit: boolean } | null>(null);

  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { ...options, timeZone: "UTC" }).format(toUtcDate(date));
  /** «sáb 28 nov», with the year when it is not this one. */
  const day = (date: string) =>
    format(date, {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
    });
  const arcName = (arc: DiceEventRow["arc"]) =>
    !arc
      ? null
      : arc.name
        ? t("diceEvents.arcLabelNamed", { number: arc.number, name: arc.name })
        : t("diceEvents.arcLabel", { number: arc.number });
  const campaignOf = (row: DiceEventRow) => campaigns.find((c) => c.id === row.campaignId)!;
  const isDm = (row: DiceEventRow) => campaignOf(row).members.find((m) => m.userId === row.userId)?.role === "DM";
  const who = (row: DiceEventRow) => (
    <CharacterName
      context="table"
      character={row.character}
      playerName={row.userName}
      isDm={isDm(row)}
      className="font-display font-semibold text-ink"
    />
  );

  const shown = open?.row;

  return (
    <>
      <div className="rounded-[var(--radius-card)] border border-border bg-bg-elevated px-3">
        <div
          aria-hidden="true"
          className={`hidden gap-3 border-b-[1px] border-border py-2 text-label font-bold uppercase text-ink-muted md:grid ${COLUMNS}`}
        >
          <span>{t("diceEvents.cell.when")}</span>
          <span>{t("diceEvents.cell.who")}</span>
          <span>{t("diceEvents.cell.roll")}</span>
          <span>{t("diceEvents.form.arc")}</span>
          <span />
        </div>
        <ul data-roll-list>
          {rows.map((row) =>
            hidden.has(row.id) ? null : (
              <li
                key={row.id}
                className={`grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b-[1px] border-border py-2 last:border-b-0 ${COLUMNS}`}
              >
                <time dateTime={row.date} className="text-help text-ink-muted">
                  <span className="block font-bold text-ink">{day(row.date)}</span>
                  {row.time}
                </time>
                <span className="flex min-w-0 items-center gap-2 text-ui">
                  {showCampaign ? (
                    <CampaignBadge tag={row.campaignTag} colorSlot={row.campaignColorSlot} labelled />
                  ) : null}
                  {who(row)}
                </span>
                <span className="flex min-w-0 justify-end md:justify-start">
                  <DiceKindPill
                    kind={row.kind}
                    onClick={() => setOpen({ row, edit: false })}
                    aria-label={`${t(`diceEvents.kind.${row.kind}`)}: ${skillLabel(row.skill, row.detail, i18n.language)}`}
                  >
                    <span className="truncate">{skillLabel(row.skill, row.detail, i18n.language)}</span>
                  </DiceKindPill>
                </span>
                <span className="hidden truncate text-help text-ink-muted md:block">{arcName(row.arc)}</span>
                <span className="hidden md:block">
                  {campaignOf(row).archived ? null : (
                    <Menu
                      label={t("menu.roll", { name: row.character?.name ?? row.userName })}
                      items={[
                        { label: t("diceEvents.edit"), icon: "pencil", onSelect: () => setOpen({ row, edit: true }) },
                        { label: t("diceEvents.delete"), destructive: true, onSelect: () => deleteRoll(row.id) },
                      ]}
                    />
                  )}
                </span>
              </li>
            ),
          )}
        </ul>
      </div>

      {shown && !open.edit ? (
        <Panel title={skillLabel(shown.skill, shown.detail, i18n.language)} onClose={() => setOpen(null)}>
          <DiceKindPill kind={shown.kind}>{t(`diceEvents.kind.${shown.kind}`)}</DiceKindPill>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-ui">
            {(
              [
                [t("diceEvents.form.player"), who(shown)],
                [t("diceEvents.cell.type"), t(`diceEvents.categoryOne.${shown.skill.category}`)],
                [t("diceEvents.cell.when"), [day(shown.date), shown.time].filter(Boolean).join(" · ")],
                [t("diceEvents.form.campaign"), showCampaign ? shown.campaignName : null],
                [t("diceEvents.form.arc"), arcName(shown.arc)],
                [t("diceEvents.cell.loggedBy"), shown.createdByName],
                [t("diceEvents.cell.originalText"), shown.originalText],
                [t("diceEvents.cell.note"), shown.note],
              ] as const
            ).map(([label, value]) =>
              value ? (
                <div key={label} className="contents">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="text-ink">{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
          <DiceEventItemActions
            event={valuesOf(shown)}
            campaign={campaignOf(shown)}
            viewerId={viewerId}
            today={today}
            onEdit={() => setOpen({ row: shown, edit: true })}
            onDeleted={() => setOpen(null)}
          />
        </Panel>
      ) : null}

      {shown && open.edit ? (
        <DiceEventFormModal
          campaigns={[campaignOf(shown)]}
          viewerId={viewerId}
          today={today}
          event={valuesOf(shown)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}
