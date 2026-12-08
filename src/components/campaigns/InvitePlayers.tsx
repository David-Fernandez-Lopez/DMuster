"use client";

import { usePathname, useRouter } from "next/navigation";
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
 * A freshly created campaign arrives with it open (`?invite=1`, RW-19); closing it drops the parameter.
 *
 * @param {{ campaignId: string; candidates: AssignableUser[]; initialOpen?: boolean }} props
 * @returns {JSX.Element}
 */
export default function InvitePlayers({
  campaignId,
  candidates,
  initialOpen = false,
}: {
  campaignId: string;
  candidates: AssignableUser[];
  initialOpen?: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(initialOpen);

  /** Folds the panel, and forgets that the page asked for it. */
  function close() {
    setOpen(false);
    if (initialOpen) router.replace(pathname, { scroll: false });
  }

  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)} className="w-full gap-2">
        <Icon name="plus" />
        {t("campaigns.players.invite")}
      </Button>
      {open ? (
        <Panel title={t("campaigns.players.invite")} onClose={close}>
          <AddPlayerPicker campaignId={campaignId} candidates={candidates} />
        </Panel>
      ) : null}
    </>
  );
}
