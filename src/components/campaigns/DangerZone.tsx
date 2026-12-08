"use client";

import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useConfirmAction } from "@/components/ui/useConfirmAction";

interface DangerZoneProps {
  campaignId: string;
  campaignName: string;
  /** Whether the campaign is archived now: the first row then unarchives. */
  archived: boolean;
  /** The signed-in DM, the target of leaving. */
  viewerId: string;
  /** Only a DM who is not the only one may leave. */
  canLeave: boolean;
}

/**
 * Ajustes' danger zone (RW-19): archive (or unarchive), delete and, with another DM around, leave. Each asks first through a
 * `ConfirmDialog` that says what is lost; unarchiving is harmless and happens in one tap. A refused request (upcoming
 * sessions, last DM) shows its reason. Deleting and leaving end on the list of campaigns.
 *
 * @param {DangerZoneProps} props
 * @returns {JSX.Element}
 */
export default function DangerZone({ campaignId, campaignName, archived, viewerId, canLeave }: DangerZoneProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const archive = useConfirmAction("campaigns.errors.unknown");
  const removal = useConfirmAction("campaigns.errors.unknown");
  const leaving = useConfirmAction("campaigns.errors.unknown");
  const url = `/api/campaigns/${campaignId}`;

  /** Sends the archive (POST) or unarchive (DELETE) request. */
  const changeArchive = () => void archive.run(() => fetch(`${url}/archive`, { method: archived ? "DELETE" : "POST" }));

  const rows = [
    {
      key: archived ? "unarchive" : "archive",
      confirm: "confirm.archiveCampaign",
      action: archive,
      onPress: archived ? changeArchive : archive.openDialog,
      onConfirm: changeArchive,
      variant: "secondary" as const,
    },
    {
      key: "delete",
      confirm: "confirm.deleteCampaign",
      action: removal,
      onPress: removal.openDialog,
      onConfirm: () =>
        void removal.run(() => fetch(url, { method: "DELETE" }), () => router.push("/campaigns")),
      variant: "danger" as const,
    },
    ...(canLeave
      ? [
          {
            key: "leave",
            confirm: "confirm.leaveCampaign",
            action: leaving,
            onPress: leaving.openDialog,
            onConfirm: () =>
              void leaving.run(
                () =>
                  fetch(`${url}/players`, {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ userId: viewerId }),
                  }),
                () => router.push("/campaigns"),
              ),
            variant: "danger" as const,
          },
        ]
      : []),
  ];

  return (
    <section aria-labelledby="dangerZone" className="rounded-[var(--radius-card)] border border-n bg-bg-elevated p-4">
      <h2 id="dangerZone" className="text-label font-extrabold uppercase text-n">
        {t("campaigns.danger.title")}
      </h2>
      <ul className="mt-2">
        {rows.map((row) => (
          <li key={row.key} className="border-t-[1px] border-border py-3 first:border-t-0 last:pb-0">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-ui font-bold text-ink">{t(`campaigns.danger.${row.key}.title`)}</p>
                <p className="text-help text-ink-muted">{t(`campaigns.danger.${row.key}.text`)}</p>
              </div>
              <Button variant={row.variant} onClick={row.onPress} disabled={row.action.pending} className="shrink-0">
                {t(`campaigns.danger.${row.key}.button`)}
              </Button>
            </div>
            {!row.action.open && row.action.error ? (
              <p className="mt-2 text-ui text-n" role="alert">
                {row.action.error}
              </p>
            ) : null}
            <ConfirmDialog
              open={row.action.open}
              title={t(`${row.confirm}.title`, { campaign: campaignName })}
              impact={t(`${row.confirm}.impact`)}
              confirmLabel={t(`${row.confirm}.action`)}
              onConfirm={row.onConfirm}
              onCancel={row.action.close}
              pending={row.action.pending}
              error={row.action.error}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
