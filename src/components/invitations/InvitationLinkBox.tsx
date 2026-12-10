"use client";

import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import { useCopyToClipboard } from "@/components/useCopyToClipboard";

/**
 * A one-time invitation link with its «Copiar» button (RW-33, taken from the profile's section). The link is shown once, since
 * only its hash is stored; where the Clipboard API is missing (plain HTTP on a LAN address) the text is selected for a manual copy.
 *
 * @param {{ link: string }} props - The raw invitation URL.
 * @returns {JSX.Element}
 */
export default function InvitationLinkBox({ link }: { link: string }) {
  const { t } = useTranslation();
  const { copyState, inputRef, copy, reset } = useCopyToClipboard();

  // A different link starts again from «Copiar».
  useEffect(() => reset(), [link, reset]);

  return (
    <div className="rounded-[var(--radius-control)] border border-brand bg-brand-soft p-3">
      <p className="text-ui font-semibold text-ink">{t("invitations.showOnce")}</p>
      <div className="mt-2 flex gap-2">
        <input
          ref={inputRef}
          type="text"
          readOnly
          value={link}
          aria-label={t("invitations.linkLabel")}
          onFocus={(event) => event.currentTarget.select()}
          className="min-h-[44px] min-w-0 flex-1 truncate rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ui text-ink"
        />
        <Button variant="secondary" onClick={() => void copy(link)} className="shrink-0">
          {copyState === "copied" ? t("invitations.copied") : t("invitations.copy")}
        </Button>
      </div>
      {copyState === "manual" ? <p className="mt-2 text-help text-ink-muted">{t("invitations.copyManual")}</p> : null}
    </div>
  );
}
