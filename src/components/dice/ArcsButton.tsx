"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import ArcManager from "@/components/campaigns/ArcManager";
import Button from "@/components/ui/Button";
import Panel from "@/components/ui/Panel";
import type { CampaignArcRow } from "@/lib/campaignArcService";

/**
 * «Gestionar arcos» (RW-18), for a DM: the arcs of one campaign in a panel.
 *
 * @param {{ campaignId: string; campaignName: string; arcs: CampaignArcRow[] }} props
 * @returns {JSX.Element}
 */
export default function ArcsButton({
  campaignId,
  campaignName,
  arcs,
}: {
  campaignId: string;
  campaignName: string;
  arcs: CampaignArcRow[];
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t("arcs.manage")}
      </Button>
      {open ? (
        <Panel title={t("arcs.title")} subtitle={campaignName} onClose={() => setOpen(false)}>
          {/* The key resets the name fields when the arcs change. */}
          <ArcManager key={arcs.map((arc) => `${arc.id}:${arc.name}`).join("|")} campaignId={campaignId} arcs={arcs} />
        </Panel>
      ) : null}
    </>
  );
}
