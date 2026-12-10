import Link from "next/link";

import Avatar from "@/components/ui/Avatar";
import CharacterName from "@/components/ui/CharacterName";
import CompactRow from "@/components/ui/CompactRow";
import Icon from "@/components/ui/Icon";
import type { CampaignSummaryData } from "@/lib/campaignSummaryService";

interface TableCardProps {
  campaignId: string;
  /** A DM of a live campaign: gets «Gestionar». */
  canManage: boolean;
  table: CampaignSummaryData["table"];
  requirements: CampaignSummaryData["requirements"];
  t: (key: string, options?: Record<string, unknown>) => string;
  className?: string;
}

/**
 * «En la mesa» (RW-16), the summary's side column on a wide screen (a phone has the Jugadores tab): who sits at the table, DMs
 * first, with their character and whether they are optional, and the next session's requirements while some are set.
 *
 * @param {TableCardProps} props
 * @returns {JSX.Element}
 */
export default function TableCard({ campaignId, canManage, table, requirements, t, className = "" }: TableCardProps) {
  const label = (text: string) => <span className="text-label font-bold uppercase text-ink-muted">{text}</span>;

  return (
    <section className={`rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-label font-bold uppercase text-ink-muted">{t("campaigns.summary.table")}</h2>
        {canManage ? (
          <Link
            href={`/campaigns/${campaignId}/players`}
            className="inline-flex min-h-[44px] items-center gap-1 text-ui font-semibold text-brand hover:underline"
          >
            {t("campaigns.summary.manage")}
            <Icon name="arrow-right" />
          </Link>
        ) : null}
      </div>
      <ul>
        {table.map((member) => (
          <CompactRow
            key={member.userId}
            leading={<Avatar name={member.name} initials={member.initials} size="md" />}
            title={
              <CharacterName context="organisation" playerName={member.name} character={member.character} isDm={member.isDm} />
            }
            tags={
              member.isDm
                ? label(t("campaigns.summary.dm"))
                : member.alwaysOptional
                  ? label(t("campaigns.players.alwaysOptional"))
                  : member.optional
                    ? label(t("campaigns.summary.optional"))
                    : null
            }
          />
        ))}
      </ul>
      {requirements ? (
        <p className="mt-2 text-help text-ink-muted">
          {[
            t("campaigns.summary.requirements", { required: requirements.required, total: requirements.total }),
            requirements.minPlayers === null ? null : t("campaigns.summary.minimum", { count: requirements.minPlayers }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}
    </section>
  );
}
