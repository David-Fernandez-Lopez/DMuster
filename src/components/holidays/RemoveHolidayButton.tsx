"use client";

import { useTranslation } from "react-i18next";

import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useConfirmAction } from "@/components/ui/useConfirmAction";

interface RemoveHolidayButtonProps {
  holidayId: string;
  /** The holiday's date as the list shows it, for the question and the button's name. */
  dateLabel: string;
  /** How many availability answers already exist on that day (or on every day of the group). */
  answerCount: number;
  /** Removes just this day (the default) or every day of the range it came with (RW-31). */
  scope?: "day" | "group";
  /** For a group: its name, and how many days it has, for the question. */
  groupName?: string | null;
  dayCount?: number;
}

/**
 * The trash button of a holiday's row, with its `ConfirmDialog` (RW-11).
 *
 * Holidays are global, so a mis-tap takes the day away from every campaign in the instance, and any campaign
 * that had already confirmed a session on it is left unable to confirm that date again. The dialog makes the
 * reach of the action visible before it happens: it counts the players who already answered that day.
 *
 * A refused removal (a session still depends on the date → 400, the DM role lost mid-session → 403, already
 * deleted → 404) shows the translated reason inside the dialog, which stays open.
 *
 * @param {RemoveHolidayButtonProps} props
 * @returns {JSX.Element}
 */
export default function RemoveHolidayButton({
  holidayId,
  dateLabel,
  answerCount,
  scope = "day",
  groupName = null,
  dayCount = 1,
}: RemoveHolidayButtonProps) {
  const { t } = useTranslation();
  const isGroup = scope === "group";
  const action = useConfirmAction("holidays.errors.unknown");

  return (
    <>
      <Button
        variant="icon"
        icon="trash"
        label={`${isGroup ? t("confirm.removeHolidayGroup.action") : t("confirm.removeHoliday.action")}: ${dateLabel}`}
        onClick={action.openDialog}
        className="shrink-0"
      />
      <ConfirmDialog
        open={action.open}
        title={
          isGroup
            ? t("confirm.removeHolidayGroup.title", { name: groupName ?? dateLabel, dates: dateLabel })
            : t("confirm.removeHoliday.title", { date: dateLabel })
        }
        impact={
          isGroup
            ? answerCount === 0
              ? t("confirm.removeHolidayGroup.impactNone", { count: dayCount })
              : t("confirm.removeHolidayGroup.impact", { count: dayCount, answers: answerCount })
            : answerCount === 0
              ? t("confirm.removeHoliday.impactNone")
              : t("confirm.removeHoliday.impact", { count: answerCount })
        }
        confirmLabel={isGroup ? t("confirm.removeHolidayGroup.action") : t("confirm.removeHoliday.action")}
        onConfirm={() =>
          void action.run(() =>
            fetch(`/api/holidays/${holidayId}${isGroup ? "?scope=group" : ""}`, {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
            }),
          )
        }
        onCancel={action.close}
        pending={action.pending}
        error={action.error}
      />
    </>
  );
}
