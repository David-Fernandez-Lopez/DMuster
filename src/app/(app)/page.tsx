import { redirect } from "next/navigation";

import CalendarBoard from "@/components/calendar/CalendarBoard";
import MonthNav from "@/components/calendar/MonthNav";
import SummaryStrip from "@/components/calendar/SummaryStrip";
import { getServerTranslation } from "@/i18n/server";
import { getPendingDayCount, getUserAvailability } from "@/lib/availabilityService";
import { auth } from "@/lib/auth";
import { getCalendarViability } from "@/lib/calendarService";
import { listUpcomingSessions } from "@/lib/confirmedSessionService";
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
  const holidayNames = Object.fromEntries(holidays.flatMap((holiday) => (holiday.name ? [[holiday.date, holiday.name]] : [])));
  const [entry, upcoming, pending] = await Promise.all([
    getCronicaEntry(session.user.id),
    listUpcomingSessions(session.user.id),
    getPendingDayCount(session.user.id),
  ]);
  const next = upcoming.find((s) => s.attendees.some((a) => a.userId === session.user.id)) ?? null;
  const { campaigns, masters, byDate, foreignSessionsByDate } = await getCalendarViability(
    session.user.id,
    rangeStart,
    rangeEnd,
    new Set(holidayDates),
  );

  return (
    <main className="mx-auto w-full max-w-wide flex-1 px-4 py-6">
      <h1 className="sr-only">{t("calendar.title")}</h1>

      <SummaryStrip next={next} pending={pending} cronica={entry.banner} today={todayIso()} />

      <CalendarBoard
        key={month}
        month={month}
        days={days}
        holidays={holidayDates}
        holidayNames={holidayNames}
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
          locale={locale}
          prevLabel={t("calendar.prevMonth")}
          nextLabel={t("calendar.nextMonth")}
          todayLabel={t("calendar.today")}
        />
      </CalendarBoard>
    </main>
  );
}
