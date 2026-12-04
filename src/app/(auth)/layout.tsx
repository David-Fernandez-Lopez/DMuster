import { getServerTranslation } from "@/i18n/server";
import Logo from "@/components/ui/Logo";

/**
 * Layout for the authentication pages (login, invitation accept). Centers a
 * branded card on the parchment background, mobile-first.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {Promise<JSX.Element>}
 */
export default async function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { t } = await getServerTranslation();

  return (
    <main className="flex flex-1 flex-col items-center justify-center p-6">
      <div className="w-full max-w-form">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex flex-col items-center gap-3">
            <Logo className="h-10 w-10" />
            <h1 className="font-display text-title font-semibold tracking-wide text-ink">
              {t("common.appName")}
            </h1>
          </div>
          <div className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-6">
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
