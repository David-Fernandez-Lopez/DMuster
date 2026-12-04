import { redirect } from "next/navigation";

import CalendarBoard from "@/components/calendar/CalendarBoard";
import CronicaBanner from "@/components/cronica/CronicaBanner";
import MonthNav from "@/components/calendar/MonthNav";
import StatusIcon from "@/components/status/StatusIcon";
import { getServerTranslation } from "@/i18n/server";
import { getUserAvailability } from "@/lib/availabilityService";
import { auth } from "@/lib/auth";
import { getCalendarViability } from "@/lib/calendarService";
import { getCronicaEntry } from "@/lib/cronica/entryService";
import { isValidIsoMonth, monthGridDays } from "@/lib/date";
import { todayIso } from "@/lib/today";
import { listHolidays } from "@/lib/holidayService";

/**
 * Calendar home (`/`). Renders the monthly grid with eligibility styling and
 * month navigation via the `?month=YYYY-MM` search param (SSR, shareable). An
 * invalid or missing param falls back silently to the current month. Requires
 * an authenticated session (verified here; the proxy also gates anonymous
 * users). Per-campaign viability chips are computed server-side via
 * `getCalendarViability` and rendered on each eligible day, together with the
 * sessions of campaigns the user is not in.
 *
 * @param {{ searchParams: Promise<{ month?: string }> }} props
 * @returns {Promise<JSX.Element>}
 */
export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const currentMonth = todayIso().slice(0, 7);
  const { month: rawMonth } = await searchParams;
  const month = rawMonth && isValidIsoMonth(rawMonth) ? rawMonth : currentMonth;

  const { t, locale } = await getServerTranslation();
  const days = monthGridDays(month);

  const rangeStart = days[0];
  const rangeEnd = days[days.length - 1];
  const [holidays, responses] = await Promise.all([
    listHolidays(),
    getUserAvailability(session.user.id, rangeStart, rangeEnd),
  ]);
  const holidayDates = holidays.map((holiday) => holiday.date);
  const entry = await getCronicaEntry(session.user.id);
  const { campaigns, masters, byDate, foreignSessionsByDate } = await getCalendarViability(
    session.user.id,
    rangeStart,
    rangeEnd,
    new Set(holidayDates),
  );

  return (
    <main className="mx-auto w-full max-w-wide flex-1 px-4 py-6">
      <h1 className="text-center font-display text-title font-semibold text-ground-ink">
        {t("calendar.title")}
      </h1>

      {entry.banner ? <CronicaBanner /> : null}

      <div className="dm-floating-pill mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-ui">
        <span className="flex items-center gap-1.5">
          <StatusIcon kind="S" className="h-3.5 w-3.5 text-s" />
          {t("calendar.legend.yes")}
        </span>
        <span className="flex items-center gap-1.5">
          <StatusIcon kind="O" className="h-3.5 w-3.5 text-o" />
          {t("calendar.legend.online")}
        </span>
        <span className="flex items-center gap-1.5">
          <StatusIcon kind="N" className="h-3.5 w-3.5 text-n" />
          {t("calendar.legend.no")}
        </span>
        <span className="flex items-center gap-1.5">
          <StatusIcon kind="T" className="h-3.5 w-3.5 text-t" />
          {t("calendar.legend.maybe")}
        </span>
        <span className="flex items-center gap-1.5">
          <StatusIcon kind="B" className="h-3.5 w-3.5 text-b" />
          {t("calendar.legend.busy")}
        </span>
        <span className="italic">{t("calendar.legend.note")}</span>
      </div>

      <CalendarBoard
        key={month}
        month={month}
        days={days}
        holidays={holidayDates}
        today={todayIso()}
        locale={locale}
        initialResponses={responses}
        campaigns={campaigns}
        masters={masters}
        viabilityByDate={byDate}
        foreignSessionsByDate={foreignSessionsByDate}
        currentUserId={session.user.id}
      >
        <MonthNav
          month={month}
          currentMonth={currentMonth}
          locale={locale}
          prevLabel={t("calendar.prevMonth")}
          nextLabel={t("calendar.nextMonth")}
          todayLabel={t("calendar.today")}
        />
      </CalendarBoard>

      <p className="mt-4 text-center text-ui text-ground-ink md:hidden">
        {t("calendar.help")}
      </p>
    </main>
  );
}
