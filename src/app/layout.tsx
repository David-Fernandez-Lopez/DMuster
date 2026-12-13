import type { Metadata, Viewport } from "next";
import { Cinzel, Manrope } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

import I18nProvider from "@/i18n/I18nProvider";
import { getLocale } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { resolveTheme, THEME_COOKIE } from "@/lib/theme";

// Display font for headings and the brand (subtle medieval serif); body/UI font.
const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cinzel",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "DMuster",
  description: "Manage player availability across your tabletop RPG campaigns.",
  // Declaring `icons` replaces the link Next would add for `app/icon.svg`, so the tab icon is listed here too: the SVG
  // first, a PNG for browsers that do not take SVG favicons, and the touch icon for iOS.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "DMuster", statusBarStyle: "black" },
};

/** Browser bar colour: the wood of the navigation bar in each theme (Pergamino light, Bosque dark). */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#6e4f35" },
    { media: "(prefers-color-scheme: dark)", color: "#2c2519" },
  ],
};

/**
 * Root layout wrapping every page in the application.
 * Resolves the request locale (user profile → cookie → default) and sets it on
 * the html tag, stamps the manual theme override (`data-theme`) resolving the
 * device cookie first and falling back to the persisted `User.theme` (so a saved
 * choice survives on a fresh browser), and provides the client-side i18n context.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {Promise<JSX.Element>}
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();

  // Theme is device-specific, so the cookie wins; the persisted `User.theme`
  // seeds a fresh browser where the cookie is absent. `auth()` is memoized per
  // request in src/lib/auth.ts, so this reuses the resolution getLocale already
  // paid for instead of issuing a second session query.
  const cookieTheme = (await cookies()).get(THEME_COOKIE)?.value;
  const session = await auth();
  const theme = resolveTheme(cookieTheme, session?.user?.theme);

  return (
    <html
      lang={locale}
      data-theme={theme}
      data-color-vision={session?.user?.colorVision ?? undefined}
      className={`h-full ${cinzel.variable} ${manrope.variable}`}
    >
      <body className="papyrus-bg min-h-full flex flex-col antialiased">
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
