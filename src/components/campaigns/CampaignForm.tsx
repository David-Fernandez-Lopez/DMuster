"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import ColorSlotPicker from "@/components/campaigns/ColorSlotPicker";
import AutoTextarea from "@/components/ui/AutoTextarea";
import Button from "@/components/ui/Button";
import ButtonLink from "@/components/ui/ButtonLink";
import CampaignBadge from "@/components/ui/CampaignBadge";
import Icon from "@/components/ui/Icon";
import InfoTip from "@/components/ui/InfoTip";
import Switch from "@/components/ui/Switch";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { nextFreeSlot } from "@/lib/campaignColor";
import { suggestTag } from "@/lib/campaignTag";
import { firstFieldErrors } from "@/lib/validation/auth";
import {
  CAMPAIGN_DESCRIPTION_MAX_LENGTH,
  CAMPAIGN_NAME_MAX_LENGTH,
  CAMPAIGN_TAG_LENGTH,
  type CampaignFormState,
  campaignSchema,
} from "@/lib/validation/campaign";

interface CampaignFormProps {
  /** When present, the form edits this campaign (PUT); otherwise it creates a new one (POST). */
  campaign?: {
    id: string;
    name: string;
    tag: string;
    description: string | null;
    colorSlot: number;
    systemId: string | null;
    showDmRolls: boolean;
  };
  /** Colour slots held by other campaigns, with the holder's tag. */
  usedColorSlots?: Record<number, string>;
  /** Role systems to pick from; the field is hidden when there are none. */
  systems?: { id: string; name: string }[];
  /** The campaign has critical/fumble entries, so its system can no longer change. */
  systemLocked?: boolean;
}

const INITIAL_STATE: CampaignFormState = {};

/** The select's value for «Sin sistema»; the empty value is the placeholder, which is not a choice. */
const NO_SYSTEM = "none";

/** Errors the service returns that belong to one field. */
const ERROR_FIELDS: Record<string, string> = {
  "campaigns.errors.colorTaken": "colorSlot",
  "campaigns.errors.systemLocked": "systemId",
  "campaigns.errors.systemInvalid": "systemId",
};

const INPUT_CLASS =
  "min-h-[44px] w-full min-w-0 rounded-[var(--radius-control)] border border-border bg-bg px-3 text-ink outline-none focus:border-brand";

/**
 * The one form to create and to edit a campaign (RW-19), with a large preview of its badge. Validates client-side with the
 * same Zod schema the API uses and writes through the REST API. When creating, the tag is suggested from the name until it is
 * typed by hand, the first free colour is preselected and a system (or «Sin sistema») has to be chosen; success goes to the
 * new campaign's players, inviting. Editing stays on the page and says so in a toast.
 *
 * @param {CampaignFormProps} props
 * @returns {JSX.Element} The campaign form.
 */
export default function CampaignForm({
  campaign,
  usedColorSlots = {},
  systems = [],
  systemLocked = false,
}: CampaignFormProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const [state, setState] = useState<CampaignFormState>(INITIAL_STATE);
  const [isPending, setIsPending] = useState(false);

  const isEdit = campaign !== undefined;
  const [name, setName] = useState(campaign?.name ?? "");
  const [typedTag, setTypedTag] = useState(campaign?.tag ?? null);
  const [colorSlot, setColorSlot] = useState(
    campaign?.colorSlot ?? nextFreeSlot(Object.keys(usedColorSlots).map(Number)),
  );
  const [system, setSystem] = useState(campaign ? (campaign.systemId ?? NO_SYSTEM) : "");
  const tag = typedTag ?? suggestTag(name, Object.values(usedColorSlots));

  /**
   * Validates the form and sends it to the campaigns API, putting each error by its field.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - The submit event.
   */
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const hasSystemField = systems.length > 0 && !systemLocked;
    const parsed = campaignSchema.safeParse({
      name,
      tag,
      description: formData.get("description"),
      colorSlot,
      // Left out (locked, or nothing to offer) the system stays as it is.
      systemId: hasSystemField ? (system === NO_SYSTEM ? "" : system) : undefined,
      // An unchecked box is not part of the form data, so it is always sent explicitly.
      showDmRolls: formData.has("showDmRolls"),
    });

    const fieldErrors = parsed.success ? {} : firstFieldErrors(z.flattenError(parsed.error).fieldErrors);
    if (hasSystemField && system === "") {
      fieldErrors.systemId = "campaigns.errors.systemRequired";
    }
    if (!parsed.success || Object.keys(fieldErrors).length > 0) {
      setState({ fieldErrors });
      return;
    }

    setState(INITIAL_STATE);
    setIsPending(true);

    try {
      const response = await fetch(isEdit ? `/api/campaigns/${campaign.id}` : "/api/campaigns", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        const error = body?.error ?? "campaigns.errors.unknown";
        const field = ERROR_FIELDS[error];
        setState(field ? { fieldErrors: { [field]: error } } : { error, fieldErrors: body?.fieldErrors });
        return;
      }

      if (isEdit) {
        toast.show({ message: t("campaigns.form.saved") });
      } else {
        router.push(`/campaigns/${body.data.id}/players?invite=1`);
      }
      router.refresh();
    } catch {
      setState({ error: "campaigns.errors.unknown" });
    } finally {
      setIsPending(false);
    }
  }

  /** A field's error, translated, or nothing. */
  const fieldError = (field: string) =>
    state.fieldErrors?.[field] ? (
      <p className="text-ui text-n" role="alert">
        {t(state.fieldErrors[field])}
      </p>
    ) : null;

  const submitLabel = t(isEdit ? "campaigns.form.submitSave" : "campaigns.form.submitCreate");

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <CampaignBadge shape="circle" size="lg" tag={tag} colorSlot={colorSlot} className="self-center" />

      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3">
          <label className="flex min-w-0 flex-col gap-1.5 text-ui font-medium text-ink">
            {t("campaigns.form.name")}
            <input
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={CAMPAIGN_NAME_MAX_LENGTH}
              aria-invalid={state.fieldErrors?.name ? true : undefined}
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-ui font-medium text-ink">
            {t("campaigns.form.tag")}
            <input
              name="tag"
              value={tag}
              onChange={(e) => setTypedTag(e.target.value.toUpperCase())}
              required
              maxLength={CAMPAIGN_TAG_LENGTH}
              aria-invalid={state.fieldErrors?.tag ? true : undefined}
              className={`${INPUT_CLASS} text-center font-extrabold uppercase`}
            />
          </label>
        </div>
        {fieldError("name")}
        {fieldError("tag")}
        {isEdit ? null : <p className="text-help text-ink-muted">{t("campaigns.form.tagHelp")}</p>}
      </div>

      <ColorSlotPicker
        name="colorSlot"
        value={colorSlot}
        onChange={setColorSlot}
        used={usedColorSlots}
        errorKey={state.fieldErrors?.colorSlot}
      />

      {systems.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="systemId" className="text-ui font-medium text-ink">
            {t("campaigns.form.system")}
          </label>
          {systemLocked ? (
            <div className="relative">
              <input
                id="systemId"
                readOnly
                value={systems.find((s) => s.id === campaign?.systemId)?.name ?? t("campaigns.form.noSystem")}
                aria-describedby="systemHelp"
                className={`${INPUT_CLASS} pr-10 text-ink-muted`}
              />
              <Icon name="lock" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            </div>
          ) : (
            <select
              id="systemId"
              name="systemId"
              value={system}
              onChange={(e) => setSystem(e.target.value)}
              aria-invalid={state.fieldErrors?.systemId ? true : undefined}
              aria-describedby="systemHelp"
              className={INPUT_CLASS}
            >
              <option value="" disabled>
                {t("campaigns.form.chooseSystem")}
              </option>
              <option value={NO_SYSTEM}>{t("campaigns.form.noSystem")}</option>
              {systems.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          )}
          {fieldError("systemId")}
          <p id="systemHelp" className="text-help text-ink-muted">
            {t(systemLocked ? "campaigns.form.systemLockedHelp" : "campaigns.form.systemHint")}
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="description" className="text-ui font-medium text-ink">
          {t("campaigns.form.description")}
        </label>
        <AutoTextarea
          id="description"
          name="description"
          maxLength={CAMPAIGN_DESCRIPTION_MAX_LENGTH}
          maxRows={16}
          placeholder={t("campaigns.form.descriptionPlaceholder")}
          defaultValue={campaign?.description ?? ""}
          aria-invalid={state.fieldErrors?.description ? true : undefined}
        />
        {fieldError("description")}
      </div>

      <div className="flex items-center gap-3">
        <Switch
          name="showDmRolls"
          defaultChecked={campaign?.showDmRolls ?? false}
          label={t("campaigns.form.showDmRolls")}
          hint={t("campaigns.form.showDmRollsShort")}
          className="flex-1"
        />
        <InfoTip label={t("campaigns.form.showDmRolls")}>{t("campaigns.form.showDmRollsHint")}</InfoTip>
      </div>

      {state.error ? (
        <p className="rounded-[var(--radius-control)] bg-n-soft px-3 py-2 text-ui text-n" role="alert">
          {t(state.error)}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {isEdit ? null : (
          <ButtonLink variant="secondary" href="/campaigns">
            {t("common.cancel")}
          </ButtonLink>
        )}
        <Button variant="primary" type="submit" disabled={isPending} className={isEdit ? "w-full" : ""}>
          {isPending ? t("common.loading") : submitLabel}
        </Button>
      </div>
    </form>
  );
}
