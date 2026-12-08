import { useTranslation } from "react-i18next";

import StatusIcon from "@/components/status/StatusIcon";
import Icon from "@/components/ui/Icon";

/**
 * The calendar's key (RW-20): the seal, the states a day shows and what «Ocupado» means, plus the view's own note.
 *
 * @param {object} props - Component props.
 * @param {string} props.note - What the view says about itself.
 * @returns {JSX.Element}
 */
export default function CalendarLegend({ note }: { note: string }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="inline-flex items-center gap-1.5">
        <Icon name="seal" className="h-3.5 w-3.5" />
        {t("calendar.legend.session")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <StatusIcon kind="S" className="h-3.5 w-3.5" />
        {t("calendar.legend.viable")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <StatusIcon kind="O" className="h-3.5 w-3.5" />
        {t("calendar.legend.online")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <StatusIcon kind="T" className="h-3.5 w-3.5" />
        {t("calendar.legend.maybe")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <StatusIcon kind="B" className="h-3.5 w-3.5" />
        {t("calendar.legend.busy")}
      </span>
      <span>{note}</span>
    </>
  );
}
