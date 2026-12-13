"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import Panel from "@/components/ui/Panel";
import DiceKindPill from "@/components/dice/DiceKindPill";
import type { UnassignedEntryCount } from "@/lib/characterService";
import { natSays } from "@/lib/fairy/quips";
import {
  CHARACTER_CONCEPT_MAX_LENGTH,
  CHARACTER_EPITAPH_MAX_LENGTH,
  CHARACTER_NAME_MAX_LENGTH,
} from "@/lib/validation/character";

import StartedSinceField, { currentStartedSince, startedSinceOf, toStartedMonth } from "./StartedSinceField";
import Icon from "@/components/ui/Icon";
import Button from "@/components/ui/Button";

/** What the modal does: a first character, a change of character, or an edit. */
export type CharacterFormMode = "create" | "change" | "edit";

interface CharacterFormModalProps {
  mode: CharacterFormMode;
  campaignId: string;
  campaignName: string;
  /** The player the character belongs to. */
  player: { userId: string; name: string };
  /** Whether the viewer is that player (wording: "your rolls" vs "Ana's rolls"). */
  isOwn: boolean;
  /** The player's active character: edited in "edit", closed in "change". */
  character?: { id: string; name: string; concept: string | null; startedMonth?: string } | null;
  /** The player's entries in the campaign without a character (offered on create). */
  unassigned: UnassignedEntryCount;
  onClose: () => void;
}

const ENDINGS = ["RETIRED", "FALLEN"] as const;

/**
 * Modal to create, change or edit a player's character in a campaign (RW-04,
 * mockups Personaje-movil and CambiarPJ-movil, on the current modal until the
 * v2 panel lands). Create can also give the new character the player's earlier
 * entries; change first asks what became of the active one (retired or fell,
 * optional epitaph). Saves through the characters API and refreshes the page.
 *
 * @param {CharacterFormModalProps} props
 * @returns {JSX.Element}
 */
export default function CharacterFormModal({
  mode,
  campaignId,
  campaignName,
  player,
  isOwn,
  character,
  unassigned,
  onClose,
}: CharacterFormModalProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const ids = useId();

  const [name, setName] = useState(mode === "edit" ? (character?.name ?? "") : "");
  const [concept, setConcept] = useState(mode === "edit" ? (character?.concept ?? "") : "");
  // Since when the character is at the table: this month for a new one, its own month on edit.
  const initialStarted =
    mode === "edit" && character?.startedMonth ? startedSinceOf(character.startedMonth) : currentStartedSince();
  const [started, setStarted] = useState(initialStarted);
  const earlier = unassigned.critical + unassigned.fumble;
  const [assign, setAssign] = useState(true);
  const [ending, setEnding] = useState<(typeof ENDINGS)[number] | null>(null);
  const [epitaph, setEpitaph] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const title =
    mode === "change"
      ? t("characters.form.changeTitle")
      : mode === "edit"
        ? t("characters.form.editTitle")
        : isOwn
          ? t("characters.form.createTitle")
          : t("characters.form.createTitleFor", { name: player.name });
  const shownName = name.trim() || t("characters.form.unnamed");
  // The month's errors belong under its field, whether the API or the service raised them.
  const startedErrorKey =
    fieldErrors.startedMonth ?? (errorKey?.startsWith("characters.errors.started") ? errorKey : null);

  /**
   * Sends the form: PUT for an edit, POST otherwise (with `close` on a change
   * and `assignPrevious` on a create).
   *
   * @param {React.FormEvent<HTMLFormElement>} event - The submit event.
   */
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "change" && !ending) {
      setErrorKey("characters.errors.endingInvalid");
      return;
    }
    setIsPending(true);
    setErrorKey(null);
    setFieldErrors({});

    try {
      const response =
        mode === "edit"
          ? await fetch(`/api/campaigns/${campaignId}/characters/${character?.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              // Only a month the person changed is sent: the stored date is kept otherwise.
              body: JSON.stringify({
                name,
                concept,
                ...(toStartedMonth(started) !== toStartedMonth(initialStarted)
                  ? { startedMonth: toStartedMonth(started) }
                  : {}),
              }),
            })
          : await fetch(`/api/campaigns/${campaignId}/characters`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                userId: player.userId,
                name,
                concept,
                startedMonth: toStartedMonth(started),
                assignPrevious: mode === "create" && earlier > 0 && assign,
                close: mode === "change" ? { status: ending, epitaph } : null,
              }),
            });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setErrorKey(body?.error ?? "characters.errors.unknown");
        setFieldErrors(body?.fieldErrors ?? {});
        return;
      }

      router.refresh();
      if (mode === "create") {
        natSays("characterCreated", { name: name.trim() });
      } else if (mode === "change" && character) {
        natSays(ending === "FALLEN" ? "characterFallen" : "characterRetired", {
          name: character.name,
          newName: name.trim(),
        });
      }
      onClose();
    } catch {
      setErrorKey("characters.errors.unknown");
    } finally {
      setIsPending(false);
    }
  }

  const fieldClass =
    "min-h-[44px] rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ink outline-none focus:border-brand";

  /** Renders the translated error under a field, if the API flagged it. */
  const fieldError = (field: string) =>
    fieldErrors[field] ? (
      <p className="text-ui text-n" role="alert">
        {t(fieldErrors[field])}
      </p>
    ) : null;

  /** "Concepto · opcional" style label. */
  const optionalLabel = (label: string) => (
    <>
      {label} <span className="font-normal text-ink-muted">· {t("characters.form.optional")}</span>
    </>
  );

  return (
    <Panel title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="-mt-2 text-ui text-ink-muted">{isOwn ? campaignName : `${campaignName} · ${player.name}`}</p>

        {mode === "change" && character ? (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-ui font-medium text-ink">
                {t("characters.form.whatBecame", { name: character.name })}
              </legend>
              {ENDINGS.map((value) => (
                <label
                  key={value}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border px-3 py-2 ${
                    ending === value ? "border-2 border-brand" : "border-border"
                  }`}
                >
                  <input
                    type="radio"
                    name={`${ids}-ending`}
                    value={value}
                    checked={ending === value}
                    onChange={() => setEnding(value)}
                    className="h-5 w-5 accent-[var(--color-brand)]"
                  />
                  <span className="flex flex-col">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                      <Icon name={value === "FALLEN" ? "fallen" : "retired"} />
                      {t(`characters.status.${value}`)}
                    </span>
                    <span className="text-ui text-ink-muted">
                      {t(value === "RETIRED" ? "characters.form.retiredHint" : "characters.form.fallenHint")}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${ids}-epitaph`} className="text-ui font-medium text-ink">
                {optionalLabel(t("characters.form.epitaph"))}
              </label>
              <input
                id={`${ids}-epitaph`}
                type="text"
                autoComplete="off"
                maxLength={CHARACTER_EPITAPH_MAX_LENGTH}
                value={epitaph}
                onChange={(e) => setEpitaph(e.target.value)}
                className={fieldClass}
              />
              {fieldError("close")}
            </div>

            <hr className="border-border" />
          </>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-name`} className="text-ui font-medium text-ink">
            {mode === "change" ? t("characters.form.newName") : t("characters.form.name")}
          </label>
          <input
            id={`${ids}-name`}
            type="text"
            required
            autoComplete="off"
            maxLength={CHARACTER_NAME_MAX_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={fieldErrors.name ? true : undefined}
            className={fieldClass}
          />
          {fieldError("name")}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-concept`} className="text-ui font-medium text-ink">
            {optionalLabel(t("characters.form.concept"))}
          </label>
          <input
            id={`${ids}-concept`}
            type="text"
            autoComplete="off"
            maxLength={CHARACTER_CONCEPT_MAX_LENGTH}
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            aria-describedby={`${ids}-concept-hint`}
            className={fieldClass}
          />
          <p id={`${ids}-concept-hint`} className="text-ui text-ink-muted">
            {t("characters.form.conceptHint")}
          </p>
          {fieldError("concept")}
        </div>

        <StartedSinceField
          id={ids}
          value={started}
          onChange={setStarted}
          error={startedErrorKey ? t(startedErrorKey) : null}
          fieldClass={fieldClass}
        />

        {mode === "create" && earlier > 0 ? (
          <div className="rounded-[var(--radius-card)] border border-border p-3">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={assign}
                onChange={(e) => setAssign(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-brand)]"
              />
              <span className="font-semibold text-ink">
                {isOwn
                  ? t("characters.form.assign", { name: shownName, count: earlier })
                  : t("characters.form.assignOther", { name: shownName, player: player.name, count: earlier })}
              </span>
            </label>
            <div className="mt-2 flex flex-wrap gap-2 pl-8">
              {unassigned.critical > 0 ? (
                <DiceKindPill kind="CRITICAL">{t("characters.criticals", { count: unassigned.critical })}</DiceKindPill>
              ) : null}
              {unassigned.fumble > 0 ? (
                <DiceKindPill kind="FUMBLE">{t("characters.fumbles", { count: unassigned.fumble })}</DiceKindPill>
              ) : null}
            </div>
            <p className="mt-2 pl-8 text-ui text-ink-muted">
              {isOwn ? t("characters.form.assignHint") : t("characters.form.assignHintOther", { player: player.name })}
            </p>
          </div>
        ) : null}

        {mode === "change" && character ? (
          <p className="text-ui text-ink-muted">
            {t("characters.form.changeNote", { old: character.name, new: shownName })}
          </p>
        ) : null}

        {errorKey && errorKey !== startedErrorKey ? (
          <p className="text-ui text-n" role="alert">
            {t(errorKey)}
          </p>
        ) : null}

        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            {mode === "create" ? t("characters.form.notNow") : t("common.cancel")}
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={isPending}
            className="flex-1"
          >
            {mode === "change"
              ? t("characters.form.saveChange")
              : mode === "edit"
                ? t("common.save")
                : t("characters.form.save")}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
