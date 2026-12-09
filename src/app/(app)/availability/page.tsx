import { redirect } from "next/navigation";

import AvailabilityList from "@/components/availability/AvailabilityList";
import { getServerTranslation } from "@/i18n/server";
import { getUserAvailability } from "@/lib/availabilityService";
import { auth } from "@/lib/auth";
import { availabilityDays } from "@/lib/availabilityHorizon";
import { listUpcomingSessions } from "@/lib/confirmedSessionService";
import WoodHeader from "@/components/ui/WoodHeader";
import { todayIso } from "@/lib/today";
import { listHolidays } from "@/lib/holidayService";
import { getUserAvailabilityHorizon } from "@/lib/userService";

/**
 * "Mi disponibilidad" page (`/availability`) — the primary flow for a player to
 * respond Sí/Tal vez/No on upcoming eligible days, one row each, grouped by weekend or holiday (RW-22). Lists the
 * default window (at least MIN_DAYS eligible days within WINDOW_DAYS, through
 * the end of the last day's month), widened to the user's saved horizon when
 * that reaches further (see `availabilityDays`). A day only says what changes
 * the answer: the session the player already attends then. The response is global per day (it
 * applies to every campaign the player belongs to). Requires an authenticated
 * session.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function AvailabilityPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { t } = await getServerTranslation();

  const start = todayIso();
  const [holidays, upcoming, horizon] = await Promise.all([
    listHolidays(),
    listUpcomingSessions(session.user.id),
    getUserAvailabilityHorizon(session.user.id),
  ]);

  const holidaySet = new Set(holidays.map((holiday) => holiday.date));
  const days = availabilityDays(start, horizon, holidaySet);
  const responses = await getUserAvailability(
    session.user.id,
    start,
    days.at(-1) ?? start,
  );
  const playing: Record<string, string[]> = {};
  for (const upcomingSession of upcoming) {
    if (upcomingSession.attendees.some((attendee) => attendee.userId === session.user.id)) {
      (playing[upcomingSession.date] ??= []).push(upcomingSession.campaignTag);
    }
  }

  return (
    <main className="mx-auto w-full max-w-list flex-1 px-4 py-6">
      <WoodHeader
        as="h1"
        wrap
        rune="ingwaz"
        title={t("availability.title")}
        subtitle={t("availability.help")}
        className="rounded-[var(--radius-card)]"
      />

      {/* Keyed by horizon: the list seeds its answers once, at mount, so a
          wider range must remount it to take in the new days' answers. */}
      <AvailabilityList
        key={horizon}
        days={days}
        initialResponses={responses}
        holidays={[...holidaySet]}
        holidayNames={Object.fromEntries(holidays.flatMap((holiday) => (holiday.name ? [[holiday.date, holiday.name]] : [])))}
        playing={playing}
        horizon={horizon}
      />
    </main>
  );
}
