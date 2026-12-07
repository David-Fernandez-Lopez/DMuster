"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import Stepper from "@/components/ui/Stepper";
import type { RequirementsWindow } from "@/lib/campaignRequirements";
import type { RequirementsPlayer } from "@/lib/campaignRequirementsService";
import { toUtcDate } from "@/lib/date";

interface RequirementsCardProps {
  campaignId: string;
  /** A DM of the campaign: gets the stepper and «Restablecer». */
  canManage: boolean;
  /** Every player (DMs excluded), with whether the next session needs them. */
  players: RequirementsPlayer[];
  /** The minimum in force, or `null`. */
  minPlayers: number | null;
  requirementsWindow: RequirementsWindow;
}

/** How long after the last tap on the stepper the minimum is saved. */
const SAVE_DELAY_MS = 600;

/**
 * «Próxima partida» on the players tab (RW-17): who is needed in words («Necesitas a 4 de 6 jugadores · mínimo 4»), until when
 * that holds and, for a DM, the minimum on a stepper that saves by itself shortly after the last tap (flushed if the page is
 * left first; a refusal is shown and the saved value comes back) and «Restablecer» to go back to the default rule.
 *
 * @param {RequirementsCardProps} props
 * @returns {JSX.Element}
 */
export default function RequirementsCard({
  campaignId,
  canManage,
  players,
  minPlayers,
  requirementsWindow,
}: RequirementsCardProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  // 0 is «no minimum» (stored as null).
  const saved = minPlayers ?? 0;
  const [value, setValue] = useState(saved);
  const [lastSaved, setLastSaved] = useState(saved);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waiting = useRef<number | null>(null);
  const requiredIds = useRef<string[]>([]);

  // The server's value changed (a refresh): follow it.
  if (saved !== lastSaved) {
    setLastSaved(saved);
    setValue(saved);
  }

  useEffect(() => {
    requiredIds.current = players.filter((player) => player.required).map((player) => player.userId);
  }, [players]);

  /** Sends a requirements request, showing why if it is refused. */
  async function send(init: RequestInit) {
    setErrorKey(null);
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/requirements`, init);
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const fieldError = body?.fieldErrors ? Object.values(body.fieldErrors as Record<string, string>)[0] : undefined;
        setErrorKey(fieldError ?? body?.error ?? "campaigns.errors.unknown");
        setValue(saved);
        return;
      }
      router.refresh();
    } catch {
      setErrorKey("campaigns.errors.unknown");
      setValue(saved);
    }
  }

  /** Saves the minimum still waiting, if any. */
  function flush() {
    if (timer.current) clearTimeout(timer.current);
    const min = waiting.current;
    if (min === null) return;
    waiting.current = null;
    void send({
      method: "PUT",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requiredUserIds: requiredIds.current, minPlayers: min === 0 ? null : min }),
    });
  }

  // The latest `flush`, for the timer and for leaving the page.
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => () => flushRef.current(), []);

  /** Shows the new minimum at once and (re)starts the wait before saving it. */
  function change(next: number) {
    setValue(next);
    setErrorKey(null);
    waiting.current = next;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), SAVE_DELAY_MS);
  }

  const total = players.length;
  const required = players.filter((player) => player.required).length;
  const hasAlwaysOptional = players.some((player) => player.alwaysOptional);
  const status = !requirementsWindow.active
    ? t(hasAlwaysOptional ? "campaigns.requirements.statusDefaultWithOptional" : "campaigns.requirements.statusDefault")
    : requirementsWindow.untilDate === null
      ? t("campaigns.requirements.statusOpen")
      : t("campaigns.requirements.statusUntil", {
          date: new Intl.DateTimeFormat(i18n.language, {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }).format(toUtcDate(requirementsWindow.untilDate)),
        });
  const minimumLabel = t("campaigns.requirements.minPlayers");

  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4">
      <h2 className="text-label font-bold uppercase text-ink-muted">{t("campaigns.summary.next")}</h2>
      {total === 0 ? (
        <p className="text-ui text-ink-muted">{t("campaigns.requirements.noPlayers")}</p>
      ) : (
        <>
          <p className="text-card font-bold text-ink">
            {t("campaigns.requirements.need", { required, count: total })}
            {value > 0 ? (
              <span className="font-normal text-ink-muted">{` · ${t("campaigns.summary.minimum", { count: value })}`}</span>
            ) : null}
          </p>
          {canManage ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-ui font-semibold text-ink">{minimumLabel}</span>
              <Stepper
                label={minimumLabel}
                value={value}
                max={total}
                format={(n) => (n === 0 ? t("campaigns.requirements.noMinimum") : t("stepper.of", { value: n, total }))}
                onChange={change}
              />
            </div>
          ) : null}
          {errorKey ? (
            <p role="alert" className="text-ui text-n">
              {t(errorKey)}
            </p>
          ) : null}
          <p className="text-help text-ink-muted">{t("campaigns.requirements.hint")}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-help text-ink-muted">{status}</p>
            {canManage && requirementsWindow.active ? (
              <Button variant="secondary" onClick={() => void send({ method: "DELETE" })}>
                {t("campaigns.requirements.reset")}
              </Button>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
