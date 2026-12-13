import Fairy from "@/components/fairy/Fairy";
import NavBar from "@/components/nav/NavBar";
import { ToastProvider } from "@/components/ui/toast/ToastProvider";
import { auth } from "@/lib/auth";
import { getPendingAnnouncements } from "@/lib/fairy/announcementService";

/**
 * Layout for the authenticated app shell. Renders the shared top navigation bar
 * above every page in the `(app)` route group (with the fade under it, `.dm-nav-fade`, RW-35), inside the `ToastProvider` that hosts the Undo notice (RW-12). Authentication is enforced
 * per-page (each page calls `auth()` and redirects anonymous users), consistent
 * with the rest of the app and the cookie check in `src/proxy.ts`. The companion fairy (FA-01) flies over every page of
 * the group for whoever has her switched on (`User.fairyEnabled`); the layout persists across navigations, so she does too.
 * She carries the announcements this person has still to read (FA-02); with her switched off none are loaded.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {Promise<JSX.Element>}
 */
export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const fairy = session?.user?.fairyEnabled === true;
  const announcements = fairy && session?.user ? await getPendingAnnouncements(session.user.id) : [];

  return (
    <ToastProvider>
      <div aria-hidden="true" className="dm-nav-fade" data-nav-fade />
      <NavBar />
      {children}
      {fairy ? <Fairy announcements={announcements} /> : null}
    </ToastProvider>
  );
}
