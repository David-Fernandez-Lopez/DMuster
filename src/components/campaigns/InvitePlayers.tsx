"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import AddPlayerPicker from "./AddPlayerPicker";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import Panel from "@/components/ui/Panel";
import type { AssignableUser } from "@/lib/campaignPlayerService";

/**
 * «Invitar a la mesa» (RW-17), the players tab's main action: a panel with the registered users not yet in the campaign.
 *
 * @param {{ campaignId: string; candidates: AssignableUser[] }} props
 * @returns {JSX.Element}
 */
export default function InvitePlayers({ campaignId, candidates }: { campaignId: string; candidates: AssignableUser[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)} className="w-full gap-2">
        <Icon name="plus" />
        {t("campaigns.players.invite")}
      </Button>
      {open ? (
        <Panel title={t("campaigns.players.invite")} onClose={() => setOpen(false)}>
          <AddPlayerPicker campaignId={campaignId} candidates={candidates} />
        </Panel>
      ) : null}
    </>
  );
}
