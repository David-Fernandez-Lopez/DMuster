"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import AddPlayerPicker from "./AddPlayerPicker";
import CreateInvitationForm from "@/components/invitations/CreateInvitationForm";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import Panel from "@/components/ui/Panel";
import type { AssignableUser } from "@/lib/campaignPlayerService";

/**
 * «Invitar a la mesa» (RW-17, RW-33), the players tab's main action: a panel with the registered users not yet in the campaign and, under it, an invitation by email that carries the campaign.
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
          <div className="flex flex-col gap-5">
            {candidates.length > 0 ? (
              <section aria-labelledby="invite-existing">
                <h3 id="invite-existing" className="mb-2 font-display text-card font-semibold text-ink">
                  {t("campaigns.players.inviteExisting")}
                </h3>
                <AddPlayerPicker campaignId={campaignId} candidates={candidates} />
              </section>
            ) : null}
            <section aria-labelledby="invite-link">
              <h3 id="invite-link" className="mb-2 font-display text-card font-semibold text-ink">
                {t("campaigns.players.inviteByLink")}
              </h3>
              <p className="mb-3 text-help text-ink-muted">{t("campaigns.players.inviteByLinkHelp")}</p>
              <CreateInvitationForm campaignId={campaignId} />
            </section>
          </div>
        </Panel>
      ) : null}
    </>
  );
}
