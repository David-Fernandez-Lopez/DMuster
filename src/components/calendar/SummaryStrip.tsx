import Link from "next/link";

import CronicaBanner from "@/components/cronica/CronicaBanner";
import Icon from "@/components/ui/Icon";
import StatusIcon from "@/components/status/StatusIcon";
import { getServerTranslation } from "@/i18n/server";
import { relativeDay, sessionRange } from "@/lib/campaignSummary";
import { toUtcDate } from "@/lib/date";

type SummaryStripProps = {
  /** The next session the viewer attends, if any. */
  next: { campaignName: string; date: string; startTime: string | null; durationMinutes: number | null } | null;
  /** Days waiting for an answer. */
  pending: number;
  /** Whether the Crónica's banner is in its period. */
  cronica: boolean;
  today: string;
};

/**
 * The strip over the calendar (RW-20): the Crónica in its season, the next session and the days to answer. Each part is hidden
 * when it has nothing to say, and the strip with none is not there.
 *
 * @param {SummaryStripProps} props
 * @returns {Promise<JSX.Element | null>}
 */
export default async function SummaryStrip({ next, pending, cronica, today }: SummaryStripProps) {
  if (!next && pending === 0 && !cronica) return null;
  const { t, locale } = await getServerTranslation();
  const day = next
    ? new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
        toUtcDate(next.date),
      )
    : "";
  const card = "flex min-h-[64px] flex-1 items-center gap-3 rounded-[var(--radius-card)] border px-4 py-2 text-ui text-ink";

  return (
    <div data-summary-strip className="mb-3 flex flex-col gap-2">
      {cronica ? <CronicaBanner /> : null}
      {next || pending > 0 ? (
        <div className="flex flex-col gap-2 md:flex-row">
          {next ? (
            <Link
              href="/sessions"
              className={`${card} border-border bg-bg-elevated`}
              data-fairy-perch="summary-next"
              data-fairy-perch-side="top"
              data-fairy-perch-at="0.8"
            >
              <Icon name="seal" className="h-5 w-5 shrink-0 text-brand" />
              <span className="min-w-0 flex-1">
                <span className="block">
                  {t("calendar.summary.next")} <strong>{next.campaignName}</strong>
                </span>
                <span className="block text-help text-ink-muted">
                  {day} · {sessionRange(next, t)} · {relativeDay(today, next.date, t)}
                </span>
              </span>
              <Icon name="arrow-right" className="shrink-0 text-brand" />
            </Link>
          ) : null}
          {pending > 0 ? (
            <Link
              href="/availability"
              className={`${card} border-[color:var(--color-t)] bg-t-soft font-bold`}
              data-fairy-perch="summary-pending"
              data-fairy-perch-side="top"
              data-fairy-perch-at="0.6"
            >
              <StatusIcon kind="T" className="h-5 w-5 shrink-0 text-t" />
              <span className="min-w-0 flex-1">{t("nav.pendingDays", { count: pending })}</span>
              <Icon name="arrow-right" className="shrink-0 text-t" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
