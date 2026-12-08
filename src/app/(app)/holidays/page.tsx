import { redirect } from "next/navigation";

import AddHolidayForm from "@/components/holidays/AddHolidayForm";
import RemoveHolidayButton from "@/components/holidays/RemoveHolidayButton";
import CompactRow from "@/components/ui/CompactRow";
import EmptyState from "@/components/ui/EmptyState";
import FoldedSection from "@/components/ui/FoldedSection";
import WoodHeader from "@/components/ui/WoodHeader";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { isDmOfAnyCampaign } from "@/lib/authz";
import { toUtcDate } from "@/lib/date";
import { countAnswersByDate, listHolidaysWithAuthor, type HolidayWithAuthor } from "@/lib/holidayService";
import { todayIso } from "@/lib/today";

/**
 * Holidays management page (RW-25), for a user who is DM of at least one campaign (no global admin role): anonymous users go
 * to `/login`, other users home, mirroring the API guard. The add form, then the upcoming extra weekdays as compact rows
 * with who added each, and the past ones folded, newest first. Fridays and weekends are playable anyway and never listed.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function HolidaysPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  if (!(await isDmOfAnyCampaign(session.user.id))) {
    redirect("/");
  }

  const { t, locale } = await getServerTranslation();
  const holidays = await listHolidaysWithAuthor();
  const answerCounts = await countAnswersByDate(holidays.map((holiday) => holiday.date));
  const today = todayIso();
  const upcoming = holidays.filter((holiday) => holiday.date >= today);
  const past = holidays.filter((holiday) => holiday.date < today).reverse();

  // Dates are stored at UTC midnight, so format them in UTC: the calendar day must not shift.
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(toUtcDate(date));

  const list = (items: HolidayWithAuthor[]) => (
    <ul className="rounded-[var(--radius-card)] border border-border bg-bg-elevated px-4">
      {items.map((holiday) => {
        const otherYear = holiday.date.slice(0, 4) !== today.slice(0, 4);
        return (
          <CompactRow
            key={holiday.id}
            leading={
              <span className="w-20 shrink-0">
                <span className="block text-ui font-bold text-ink">
                  {format(holiday.date, { day: "numeric", month: "short" }).replace(/\./g, "")}
                </span>
                <span className="block text-help text-ink-muted">{format(holiday.date, { weekday: "long" })}</span>
              </span>
            }
            title={
              <span className="text-ui font-normal">
                {holiday.createdById === session.user.id
                  ? t("holidays.addedByYou")
                  : t("holidays.addedBy", { name: holiday.authorName })}
              </span>
            }
            subtitle={otherYear ? holiday.date.slice(0, 4) : undefined}
            action={
              <RemoveHolidayButton
                holidayId={holiday.id}
                dateLabel={format(holiday.date, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  ...(otherYear ? { year: "numeric" } : {}),
                })}
                answerCount={answerCounts[holiday.date] ?? 0}
              />
            }
          />
        );
      })}
    </ul>
  );

  return (
    <main className="mx-auto w-full max-w-list flex-1 px-4 py-6">
      <WoodHeader
        as="h1"
        wrap
        rune="jera"
        title={t("holidays.title")}
        subtitle={t("holidays.scope")}
        className="rounded-[var(--radius-card)]"
      />

      <div className="mt-4">
        <AddHolidayForm holidayDates={holidays.map((holiday) => holiday.date)} />
      </div>

      {holidays.length === 0 ? (
        <div className="mt-6">
          <EmptyState illustration="scroll" title={t("holidays.empty")} />
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          <section aria-labelledby="holidays-upcoming">
            <h2 id="holidays-upcoming" className="mb-2 font-display text-section font-semibold text-ground-ink">
              {t("holidays.upcoming")}
            </h2>
            {upcoming.length > 0 ? list(upcoming) : <p className="text-ui text-ground-ink">{t("holidays.noUpcoming")}</p>}
          </section>
          {past.length > 0 ? (
            <FoldedSection title={t("holidays.past")} count={past.length}>
              {list(past)}
            </FoldedSection>
          ) : null}
        </div>
      )}
    </main>
  );
}
