"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import Panel from "@/components/ui/Panel";
import CharacterFormModal from "@/components/characters/CharacterFormModal";
import DiceKindIcon from "@/components/dice/DiceKindIcon";
import { DICE_KIND_LOOK } from "@/components/dice/DiceKindPill";
import SkillCombobox from "@/components/dice/SkillCombobox";
import type { DiceEventKind } from "@/generated/prisma/enums";
import { DICE_SKILL_MAX_LENGTH } from "@/lib/diceSkill";
import type { DiceEventCampaignContext, DiceEventSkill } from "@/lib/diceEventService";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import ButtonLink from "@/components/ui/ButtonLink";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { skillLabel } from "@/lib/diceSkillLabel";

/** The editable fields of an entry, as the form holds them. */
export type DiceEventFormValues = {
  id: string;
  campaignId: string;
  userId: string;
  kind: DiceEventKind;
  /** The catalogue entry (the whole object, so a deactivated one can still be listed). */
  skill: DiceEventSkill;
  detail: string | null;
  date: string;
  time: string | null;
  arcId: string | null;
  sessionId: string | null;
};

interface DiceEventFormModalProps {
  /** Campaigns the user can log into (one when the page is scoped to a campaign). */
  campaigns: DiceEventCampaignContext[];
  /** Id of the signed-in user: the default player. */
  viewerId: string;
  /** "YYYY-MM-DD" of today: the latest date an edit may set. */
  today: string;
  /** The entry being edited; omit to create a new one. */
  event?: DiceEventFormValues;
  /** Create mode: player to preselect (ignored if they are not a selectable member). */
  initialUserId?: string;
  /** Create mode: kind to preselect. */
  initialKind?: DiceEventKind;
  /** Called on any close path. */
  onClose: () => void;
}

const KINDS: DiceEventKind[] = ["CRITICAL", "FUMBLE"];

/**
 * Modal form to log a critical or fumble, or to edit one. Any member may log
 * for any member of the campaign. What was rolled is picked from the closed
 * catalogue of the campaign's role system (skills, attributes and conditions in
 * three groups), with a free "detail" only for entries that allow it (a Lore), and
 * mandatory for the "Custom" ones. A
 * campaign without a system cannot log anything, so the form says so instead.
 * The date and time are not asked when logging (the server stamps the moment
 * of saving); only editing shows them, to correct an entry. The campaign of an
 * existing entry is fixed. On success the server-rendered list refreshes and
 * the modal closes; a failure shows the translated error and keeps the values.
 *
 * @param {DiceEventFormModalProps} props
 * @returns {JSX.Element}
 */
export default function DiceEventFormModal({
  campaigns,
  viewerId,
  today,
  event,
  initialUserId,
  initialKind,
  onClose,
}: DiceEventFormModalProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const ids = useId();
  const isEdit = Boolean(event);

  const [campaignId, setCampaignId] = useState(event?.campaignId ?? campaigns[0]?.id ?? "");
  const campaign = campaigns.find((c) => c.id === campaignId);
  const [userId, setUserId] = useState(
    event?.userId ??
      (initialUserId && campaign?.members.some((m) => m.userId === initialUserId) ? initialUserId : undefined) ??
      (campaign?.members.some((m) => m.userId === viewerId) ? viewerId : (campaign?.members[0]?.userId ?? "")),
  );
  const [kind, setKind] = useState<DiceEventKind>(event?.kind ?? initialKind ?? "CRITICAL");
  const [skillId, setSkillId] = useState(event?.skill.id ?? "");
  const [detail, setDetail] = useState(event?.detail ?? "");
  const [date, setDate] = useState(event?.date ?? "");
  const [time, setTime] = useState(event?.time ?? "");
  const [arcId, setArcId] = useState(event?.arcId ?? campaign?.arcs.at(-1)?.id ?? "");
  const [addingCharacter, setAddingCharacter] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // The campaign's active catalogue, plus the entry being edited if it has been
  // deactivated since (it must stay selectable or the edit would silently change it).
  const options: DiceEventSkill[] = [
    ...(campaign?.skills ?? []),
    ...(event && campaign && !campaign.skills.some((s) => s.id === event.skill.id) ? [event.skill] : []),
  ];
  const chosen = options.find((s) => s.id === skillId);

  /**
   * Switches campaign (create mode only): the player, arc and catalogue entry
   * must belong to the new one, so they fall back to the defaults of that campaign.
   *
   * @param {string} nextId - Id of the chosen campaign.
   */
  function handleCampaignChange(nextId: string) {
    const next = campaigns.find((c) => c.id === nextId);
    setCampaignId(nextId);
    setUserId(
      next?.members.some((m) => m.userId === viewerId) ? viewerId : (next?.members[0]?.userId ?? ""),
    );
    setArcId(next?.arcs.at(-1)?.id ?? "");
    setSkillId("");
    setDetail("");
  }

  /**
   * Sends the entry (POST to create, PUT to edit). On success refreshes the
   * list and closes; on failure keeps the form open with the error.
   *
   * @param {React.FormEvent<HTMLFormElement>} submitEvent - The submit event.
   */
  async function handleSubmit(submitEvent: React.FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    setIsPending(true);
    setErrorKey(null);
    setFieldErrors({});

    try {
      const response = await fetch(
        isEdit ? `/api/dice-events/${event?.id}` : `/api/campaigns/${campaignId}/dice-events`,
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId,
            kind,
            skillId,
            detail: chosen?.allowsDetail ? detail : null,
            ...(isEdit ? { date, time } : {}),
            arcId: arcId || null,
            sessionId: event?.sessionId ?? null,
          }),
        },
      );

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "diceEvents.errors.unknown");
        setFieldErrors(body?.fieldErrors ?? {});
        return;
      }

      router.refresh();
      if (!isEdit) {
        const created = await response.json().catch(() => null);
        const newId: string | undefined = created?.data?.id;
        toast.show({
          message: t("toast.rollLogged", {
            kind: t(`diceEvents.kind.${kind}`),
            skill: chosen ? skillLabel(chosen, chosen.allowsDetail ? detail : null, i18n.language) : "",
          }),
          undoFailedMessage: t("toast.undoFailed"),
          onUndo: newId
            ? async () => {
                const undone = await fetch(`/api/dice-events/${newId}`, { method: "DELETE" });
                if (!undone.ok) {
                  throw new Error(`Could not delete the new roll (${undone.status})`);
                }
                router.refresh();
              }
            : undefined,
        });
      }
      onClose();
    } catch {
      setErrorKey("diceEvents.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  const fieldClass =
    "min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ink outline-none focus:border-brand";

  /** Renders the translated error under a field, if the API flagged it. */
  const fieldError = (name: string) =>
    fieldErrors[name] ? (
      <p className="text-ui text-n" role="alert">
        {t(fieldErrors[name])}
      </p>
    ) : null;

  const title = isEdit ? t("diceEvents.form.editTitle") : t("diceEvents.form.createTitle");
  const arc = campaign?.arcs.find((a) => a.id === arcId);
  const subtitle = isEdit
    ? undefined
    : [t("diceEvents.form.now"), arc ? t("diceEvents.arcLabel", { number: arc.number }) : null]
        .filter(Boolean)
        .join(" · ");

  // A player without a character gets "Add character", if the viewer may create
  // it (themselves or a DM of the campaign). DMs never have one.
  const selected = campaign?.members.find((m) => m.userId === userId);
  const canAddCharacter =
    !isEdit &&
    selected?.role === "PLAYER" &&
    !selected.character &&
    (selected.userId === viewerId || Boolean(campaign?.viewerIsDm));

  if (addingCharacter && campaign && selected) {
    return (
      <CharacterFormModal
        mode="create"
        campaignId={campaign.id}
        campaignName={campaign.name}
        player={{ userId: selected.userId, name: selected.name }}
        isOwn={selected.userId === viewerId}
        unassigned={selected.unassigned}
        onClose={() => setAddingCharacter(false)}
      />
    );
  }

  // No system, nothing to pick from: say how to fix it rather than show a dead form.
  if (campaign && !campaign.system) {
    return (
      <Panel title={title} onClose={onClose}>
        <p className="text-ui text-ink">{t("diceEvents.noSystem")}</p>
        <div className="mt-4 flex gap-2">
          <ButtonLink
            variant="primary"
            href={`/campaigns/${campaign.id}/settings`}
            className="flex-1"
          >
            {t("diceEvents.noSystemAction")}
          </ButtonLink>
          <Button variant="secondary" onClick={onClose}>
            {t("common.close")}
          </Button>
        </div>
      </Panel>
    );
  }

  // Nobody to log for: the campaign hides its DMs and has no other member.
  if (campaign && campaign.members.length === 0) {
    return (
      <Panel title={title} onClose={onClose}>
        <p className="text-ui text-ink">{t("diceEvents.noPlayers")}</p>
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            {t("common.close")}
          </Button>
        </div>
      </Panel>
    );
  }

  /** Who the roll is for, as the button names them: the character, else the player. */
  const rollerName = selected?.character?.name ?? selected?.name ?? "";
  const suggestedId = campaign?.suggested?.[userId];
  /** A tile of a radio group: the input is there for the keyboard and assistive technology, the tile is what is seen. */
  const tile =
    "relative flex min-h-[56px] cursor-pointer flex-col items-center justify-center rounded-[var(--radius-control)] px-1 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand";

  return (
    <Panel title={title} subtitle={subtitle} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {campaigns.length > 1 || isEdit ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-campaign`} className="text-ui font-medium text-ink">
              {t("diceEvents.form.campaign")}
            </label>
            <select
              id={`${ids}-campaign`}
              value={campaignId}
              disabled={isEdit}
              onChange={(e) => handleCampaignChange(e.target.value)}
              className={fieldClass}
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <fieldset>
          <legend className="mb-1.5 text-ui font-medium text-ink">{t("diceEvents.form.who")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {campaign?.members.map((m) => (
              <label
                key={m.userId}
                className={`${tile} ${userId === m.userId ? "border-2 border-brand bg-brand-soft" : "border border-border bg-bg"}`}
              >
                <input
                  type="radio"
                  name={`${ids}-player`}
                  value={m.userId}
                  checked={userId === m.userId}
                  onChange={() => setUserId(m.userId)}
                  className="sr-only"
                />
                <span className="w-full truncate font-display text-ui font-semibold text-ink">
                  {m.character?.name ?? m.name}
                </span>
                <span className={`w-full truncate text-help ${userId === m.userId ? "text-ink" : "text-ink-muted"}`}>
                  {m.character ? m.name : t(m.role === "DM" ? "characters.npc" : "characters.noneOther")}
                </span>
              </label>
            ))}
          </div>
          {canAddCharacter ? (
            <button
              type="button"
              onClick={() => setAddingCharacter(true)}
              className="min-h-[44px] text-ui font-semibold text-brand hover:underline"
            >
              {t("characters.add")}
            </button>
          ) : null}
          {fieldError("userId")}
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-ui font-medium text-ink">{t("diceEvents.form.what")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map((k) => (
              <label
                key={k}
                // Each kind keeps its own shape; the chosen one gets a ring around it.
                className={`${tile} !flex-row gap-2 text-ui font-bold ${DICE_KIND_LOOK[k]} ${
                  kind === k ? "outline outline-2 outline-offset-2 outline-brand" : ""
                }`}
              >
                <input
                  type="radio"
                  name={`${ids}-kind`}
                  value={k}
                  checked={kind === k}
                  onChange={() => setKind(k)}
                  className="sr-only"
                />
                <DiceKindIcon kind={k} />
                {t(`diceEvents.kind.${k}`)}
                {kind === k ? <Icon name="check" className="h-4 w-4" /> : null}
              </label>
            ))}
          </div>
          {fieldError("kind")}
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-skill`} className="text-ui font-medium text-ink">
            {t("diceEvents.form.skill")}
          </label>
          <SkillCombobox
            key={campaignId}
            id={`${ids}-skill`}
            options={options}
            value={skillId}
            onChange={setSkillId}
            locale={i18n.language}
            suggestedId={isEdit ? undefined : suggestedId}
            suggestedHint={t("diceEvents.form.mostUsed", { name: rollerName })}
          />
          {campaign?.system ? (
            <p className="text-help text-ink-muted">
              {t("diceEvents.form.skillHint", { system: campaign.system.name })}
            </p>
          ) : null}
          {fieldError("skillId")}
        </div>

        {chosen?.allowsDetail ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-detail`} className="text-ui font-medium text-ink">
              {chosen.requiresDetail ? t("diceEvents.form.detailRequired") : t("diceEvents.form.detail")}
            </label>
            <input
              id={`${ids}-detail`}
              type="text"
              required={chosen.requiresDetail}
              autoComplete="off"
              maxLength={DICE_SKILL_MAX_LENGTH}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              className={`${fieldClass} uppercase`}
            />
            {fieldError("detail")}
          </div>
        ) : null}

        {isEdit ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${ids}-date`} className="text-ui font-medium text-ink">
                {t("diceEvents.form.date")}
              </label>
              <input
                id={`${ids}-date`}
                type="date"
                required
                max={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={fieldClass}
              />
              {fieldError("date")}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${ids}-time`} className="text-ui font-medium text-ink">
                {t("diceEvents.form.time")}
              </label>
              <input
                id={`${ids}-time`}
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={fieldClass}
              />
              {fieldError("time")}
            </div>
          </div>
        ) : null}

        {campaign && campaign.arcs.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${ids}-arc`} className="text-ui font-medium text-ink">
              {t("diceEvents.form.arc")}
            </label>
            <select
              id={`${ids}-arc`}
              value={arcId}
              onChange={(e) => setArcId(e.target.value)}
              className={fieldClass}
            >
              <option value="">{t("diceEvents.form.noArc")}</option>
              {campaign.arcs.map((arc) => (
                <option key={arc.id} value={arc.id}>
                  {arc.name
                    ? t("diceEvents.arcLabelNamed", { number: arc.number, name: arc.name })
                    : t("diceEvents.arcLabel", { number: arc.number })}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {errorKey ? (
          <p className="rounded-[var(--radius-control)] bg-n-soft px-3 py-2 text-ui text-n" role="alert">
            {t(errorKey)}
          </p>
        ) : null}

        <div className="flex gap-2">
          <Button
            variant="primary"
            type="submit"
            disabled={
              isPending ||
              !userId ||
              skillId === "" ||
              (chosen?.requiresDetail === true && detail.trim() === "") ||
              (isEdit && date === "")
            }
            className="flex-1"
          >
            {isPending
              ? t("common.loading")
              : isEdit
                ? t("diceEvents.form.submit")
                : t(kind === "CRITICAL" ? "diceEvents.form.submitCritical" : "diceEvents.form.submitFumble", {
                    name: rollerName,
                  })}
          </Button>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isPending}
          >
            {t("common.cancel")}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
