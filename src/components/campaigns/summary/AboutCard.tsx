import Link from "next/link";

import Icon from "@/components/ui/Icon";
import type { CampaignSummaryData } from "@/lib/campaignSummaryService";

interface AboutCardProps {
  campaignId: string;
  description: string | null;
  isDm: boolean;
  figures: CampaignSummaryData["figures"];
  t: (key: string, options?: Record<string, unknown>) => string;
}

/**
 * «La campaña» (RW-16): the description and a few figures — games and hours, then the average attendance and rhythm for the DM, or
 * their own attendance for a player; a figure with no data is left out — with the way to the campaign's statistics.
 *
 * @param {AboutCardProps} props
 * @returns {JSX.Element}
 */
export default function AboutCard({ campaignId, description, isDm, figures, t }: AboutCardProps) {
  const attendance = isDm ? figures.averageAttendancePct : figures.myAttendancePct;
  const items =
    figures.played === 0
      ? []
      : [
          { value: String(figures.played), label: t("campaigns.summary.games", { count: figures.played }) },
          figures.hours === null
            ? null
            : { value: `${Math.round(figures.hours)} h`, label: t("campaigns.summary.hours") },
          attendance === null
            ? null
            : {
                value: `${Math.round(attendance)} %`,
                label: t(isDm ? "campaigns.summary.avgAttendance" : "campaigns.summary.myAttendance"),
              },
          isDm && figures.gapDays !== null
            ? { value: t("campaigns.summary.rhythmValue", { count: figures.gapDays }), label: t("campaigns.summary.rhythm") }
            : null,
        ].filter((item) => item !== null);

  return (
    <section className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      <h2 className="text-label font-bold uppercase text-ink-muted">{t("campaigns.summary.about")}</h2>
      <p className="mt-2 whitespace-pre-line break-words text-body text-ink">
        {description ?? t("campaigns.summary.emptyText")}
      </p>

      <div className="mt-3 border-t-[1px] border-border pt-3">
        {items.length > 0 ? (
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            {items.map((item) => (
              <div key={item.label} className="flex flex-col-reverse">
                <dt className="text-help text-ink-muted">{item.label}</dt>
                <dd className="font-display text-figure font-semibold text-brand">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-ui text-ink-muted">{t("campaigns.summary.noGames")}</p>
        )}
        <Link
          href={`/statistics/campaigns/${campaignId}`}
          className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-ui font-semibold text-brand hover:underline"
        >
          {t("campaigns.summary.stats")}
          <Icon name="arrow-right" />
        </Link>
      </div>
    </section>
  );
}
