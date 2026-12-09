"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { campaignColor } from "@/lib/campaignColor";
import type { Rhythm } from "@/lib/statistics/metrics";

import { monthInitial, monthLabel, monthShort } from "./format";
import StatCard, { CardLabel } from "./StatCard";

/** Height of the bars area, in px. */
const BARS_HEIGHT = 116;

/** A segment this tall has room for its campaign's tag. */
const TAG_MIN_HEIGHT = 18;

/** Axis shows three-letter months up to this many months, initials beyond. */
const SHORT_AXIS_MAX_MONTHS = 12;

interface MonthlyStackedChartProps {
  months: Rhythm["months"];
  monthMax: number;
  /** Campaigns to list in the legend, in the fixed ramp order. */
  legend: { campaignId: string }[];
  campaigns: Record<string, { tag: string; name: string; colorSlot: number }>;
}

/**
 * Stacked bars of sessions per month, one tone per campaign. Tapping a legend
 * chip, or a bar segment, highlights that campaign (the rest fade to 18%
 * opacity); tapping it again clears the highlight. Each segment is a button
 * that names its campaign and count in a tooltip and to screen readers, so the
 * colour is never the only way to tell campaigns apart; where the segment is big
 * enough it also shows the campaign's 2-letter tag (RW-28). The highlight is local
 * state, never persisted.
 *
 * @param {MonthlyStackedChartProps} props - Months, scale, legend and campaign data.
 * @returns {JSX.Element}
 */
export default function MonthlyStackedChart({
  months,
  monthMax,
  legend,
  campaigns,
}: MonthlyStackedChartProps) {
  const { t, i18n } = useTranslation();
  const [highlight, setHighlight] = useState<string | null>(null);
  const locale = i18n.language;
  const short = months.length <= SHORT_AXIS_MAX_MONTHS;

  return (
    <StatCard wide>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <CardLabel>{t("statistics.rhythm.perMonth")}</CardLabel>
        <span className="text-label text-ink-muted">
          {highlight
            ? t("statistics.rhythm.highlighting", {
                name: campaigns[highlight]?.name,
                count: months.reduce(
                  (sum, month) => sum + (month.segments.find((segment) => segment.campaignId === highlight)?.n ?? 0),
                  0,
                ),
              })
            : t("statistics.rhythm.highlightHint")}
        </span>
      </div>

      <div className="flex items-end gap-1" style={{ height: BARS_HEIGHT + 20 }}>
        {months.map((month) => (
          <div
            key={month.key}
            role="group"
            aria-label={t("statistics.rhythm.chartLabel", {
              month: monthLabel(month.key, locale),
              count: month.total,
            })}
            className="@container flex h-full min-w-0 flex-1 flex-col justify-end"
          >
            <div className="mb-0.5 text-center text-label font-bold text-ink-muted">
              {month.total || ""}
            </div>
            <div className="flex flex-col-reverse gap-px">
              {month.segments.map((segment) => {
                const campaign = campaigns[segment.campaignId];
                const label = t("statistics.rhythm.segmentTitle", {
                  tag: campaign?.tag,
                  name: campaign?.name,
                  count: segment.n,
                });
                const height = (segment.n / monthMax) * BARS_HEIGHT;
                return (
                  <button
                    key={segment.campaignId}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={highlight === segment.campaignId}
                    onClick={() =>
                      setHighlight(highlight === segment.campaignId ? null : segment.campaignId)
                    }
                    style={{
                      height,
                      background: campaignColor(campaign?.colorSlot ?? 0),
                      opacity: highlight && highlight !== segment.campaignId ? 0.18 : 1,
                    }}
                    className="flex w-full cursor-pointer items-center justify-center overflow-hidden rounded-[var(--radius-cell)] p-0 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
                  >
                    {height >= TAG_MIN_HEIGHT ? (
                      // Ink on the card's colour, so it reads over any campaign colour in both themes.
                      <span
                        data-segment-tag
                        aria-hidden="true"
                        className="hidden rounded-[var(--radius-cell)] bg-bg-elevated px-0.5 text-label leading-tight font-bold text-ink @min-[24px]:inline"
                      >
                        {campaign?.tag}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div aria-hidden="true" className="mt-1.5 flex gap-1 border-t-[1px] border-border pt-[5px]">
        {months.map((month) => (
          <div
            key={month.key}
            className="min-w-0 flex-1 text-center text-label font-semibold text-ink-muted"
          >
            {short ? monthShort(month.key, locale) : monthInitial(month.key, locale)}
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {legend.map(({ campaignId }) => {
          const campaign = campaigns[campaignId];
          const active = highlight === campaignId;
          return (
            <button
              key={campaignId}
              type="button"
              aria-pressed={active}
              onClick={() => setHighlight(active ? null : campaignId)}
              style={{ opacity: highlight && !active ? 0.55 : 1 }}
              className={`flex items-center gap-[5px] rounded-full border bg-bg py-[3px] pl-[5px] pr-[9px] text-label font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                active ? "border-brand" : "border-border"
              }`}
            >
              <span
                aria-hidden="true"
                style={{ background: campaignColor(campaign?.colorSlot ?? 0) }}
                className="h-3 w-3 rounded-full"
              />
              {campaign?.tag}
            </button>
          );
        })}
      </div>
    </StatCard>
  );
}
