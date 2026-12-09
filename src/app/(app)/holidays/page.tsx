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
import { isRegularPlayDay, toUtcDate } from "@/lib/date";
import { groupHolidays, type HolidayRow } from "@/lib/holidayGroups";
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
  const rows = groupHolidays(holidays);
  const lastDay = (row: HolidayRow) => row.days[row.days.length - 1].date;
  const upcoming = rows.filter((row) => lastDay(row) >= today);
  const past = rows.filter((row) => lastDay(row) < today).reverse();

  // Dates are stored at UTC midnight, so format them in UTC: the calendar day must not shift.
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(toUtcDate(date));
  const short = (date: string) => format(date, { day: "numeric", month: "short" }).replace(/\./g, "");
  const longDate = (date: string, otherYear: boolean) =>
    format(date, { weekday: "long", day: "numeric", month: "long", ...(otherYear ? { year: "numeric" } : {}) });
  const author = (holiday: HolidayWithAuthor) =>
    holiday.createdById === session.user.id ? t("holidays.addedByYou") : t("holidays.addedBy", { name: holiday.authorName });

  /** The «8 dic / martes» block of a day on its own, or «24 – 27 dic / 4 días» of a range. */
  const leading = (row: HolidayRow) => {
    const first = row.days[0].date;
    const last = lastDay(row);
    return (
      <span className="w-20 shrink-0">
        <span className="block text-ui font-bold text-ink">
          {row.isGroup ? `${Number(first.slice(8))} – ${short(last)}` : short(first)}
        </span>
        <span className="block text-help text-ink-muted">
          {row.isGroup ? t("holidays.days", { count: row.days.length }) : format(first, { weekday: "long" })}
        </span>
      </span>
    );
  };

  const list = (items: HolidayRow[]) => (
    <ul className="rounded-[var(--radius-card)] border border-border bg-bg-elevated px-4">
      {items.map((row) => {
        const first = row.days[0];
        const otherYear = first.date.slice(0, 4) !== today.slice(0, 4);
        const sumAnswers = row.days.reduce((sum, day) => sum + (answerCounts[day.date] ?? 0), 0);
        // A named Friday to Sunday is playable anyway: it only carries the name.
        const nameOnly = !row.isGroup && first.name && isRegularPlayDay(first.date);
        return (
          <CompactRow
            key={row.key}
            leading={leading(row)}
            title={<span data-holiday-name>{first.name ?? t("holidays.unnamed")}</span>}
            subtitle={
              <span className="font-normal">
                {nameOnly ? `${t("holidays.nameOnly")} · ` : ""}
                {nameOnly ? author(first).toLowerCase() : author(first)}
                {otherYear ? ` · ${first.date.slice(0, 4)}` : ""}
              </span>
            }
            action={
              <RemoveHolidayButton
                holidayId={first.id}
                scope={row.isGroup ? "group" : "day"}
                groupName={first.name}
                dayCount={row.days.length}
                dateLabel={
                  row.isGroup
                    ? `${Number(first.date.slice(8))} – ${short(lastDay(row))}`
                    : longDate(first.date, otherYear)
                }
                answerCount={sumAnswers}
              />
            }
            below={
              row.isGroup ? (
                <FoldedSection onCard title={t("holidays.seeDays")} count={row.days.length}>
                  <ul>
                    {row.days.map((day) => (
                      <CompactRow
                        key={day.id}
                        leading={
                          <span className="w-20 shrink-0 text-ui font-bold text-ink">{short(day.date)}</span>
                        }
                        title={<span className="font-normal">{format(day.date, { weekday: "long" })}</span>}
                        subtitle={isRegularPlayDay(day.date) ? t("holidays.nameOnly") : t("holidays.becomesPlayable")}
                        action={
                          <RemoveHolidayButton
                            holidayId={day.id}
                            dateLabel={longDate(day.date, otherYear)}
                            answerCount={answerCounts[day.date] ?? 0}
                          />
                        }
                      />
                    ))}
                  </ul>
                </FoldedSection>
              ) : undefined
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
