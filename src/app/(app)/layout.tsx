import NavBar from "@/components/nav/NavBar";
import { ToastProvider } from "@/components/ui/toast/ToastProvider";

/**
 * Layout for the authenticated app shell. Renders the shared top navigation bar
 * above every page in the `(app)` route group (with the fade under it, `.dm-nav-fade`, RW-35), inside the `ToastProvider` that hosts the Undo notice (RW-12). Authentication is enforced
 * per-page (each page calls `auth()` and redirects anonymous users), consistent
 * with the rest of the app and the cookie check in `src/proxy.ts`.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ToastProvider>
      <div aria-hidden="true" className="dm-nav-fade" data-nav-fade />
      <NavBar />
      {children}
    </ToastProvider>
  );
}
