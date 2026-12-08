import { redirect } from "next/navigation";

import SessionCard from "@/components/sessions/SessionCard";
import EmptyState from "@/components/ui/EmptyState";
import WoodHeader from "@/components/ui/WoodHeader";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { listUpcomingSessions } from "@/lib/confirmedSessionService";
import { nowStamp } from "@/lib/today";

/**
 * "Próximas partidas" page (`/sessions`) — the user's own campaigns' active confirmed sessions from today on, soonest first,
 * as cards in one to three columns (RW-23). Requires an authenticated session; anonymous users are redirected to `/login`.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function SessionsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { t } = await getServerTranslation();
  const sessions = await listUpcomingSessions(session.user.id);
  const now = nowStamp();

  return (
    <main className="mx-auto w-full max-w-wide flex-1 px-4 py-6">
      <WoodHeader as="h1" wrap rune="raidho" title={t("sessions.title")} className="rounded-[var(--radius-card)]" />

      {sessions.length === 0 ? (
        <div className="mt-6">
          <EmptyState illustration="map" title={t("sessions.empty")} action={{ label: t("calendar.title"), href: "/" }} />
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sessions.map((upcomingSession) => (
            <SessionCard key={upcomingSession.id} session={upcomingSession} viewerId={session.user.id} now={now} />
          ))}
        </ul>
      )}
    </main>
  );
}
