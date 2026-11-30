import { notFound, redirect } from "next/navigation";

import CronicaViewer from "@/components/cronica/CronicaViewerClient";
import CronicaScreen from "@/components/cronica/screens/CronicaScreen";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import { screenList, type CronicaI18n } from "@/lib/cronica";
import { buildYear } from "@/lib/cronica/cronicaService";
import { isCronicaOpen } from "@/lib/cronica/opening";
import type { CronicaYear } from "@/lib/cronica/year";

const YEAR = 2026;

type PageProps = { searchParams: Promise<{ p?: string; demo?: string }> };

/**
 * Loads the handoff's sample players for `?demo=<variant>` (development only),
 * so the 13 screens of the prototype's Lucía can be walked and compared with
 * the captures. The fixtures stay out of the production bundle's code path.
 *
 * @param {string} variant - Sample player key.
 * @returns {Promise<CronicaYear | null>} The sample chronicle, or null.
 */
async function demoYear(variant: string): Promise<CronicaYear | null> {
  const { SAMPLE_CAMPAIGNS, SAMPLE_GROUP, SAMPLE_HOLIDAYS, SAMPLE_PLAYERS } = await import(
    "@/lib/cronica/__fixtures__/samplePlayers"
  );
  const player = SAMPLE_PLAYERS[variant];
  return player ? { player, group: SAMPLE_GROUP, campaigns: SAMPLE_CAMPAIGNS, holidays: SAMPLE_HOLIDAYS } : null;
}

/**
 * The Crónica 2026 viewer: the signed-in player's chronicle, one screen at a
 * time (`?p=N`). Every page is rendered here, on the server, with its text and
 * logic; the client viewer only navigates. Answers 404 while the chronicle is
 * closed (production until CR-09) or for someone with no chronicle.
 *
 * @param {PageProps} props - `?p=` (1-based screen) and, outside production, `?demo=`.
 * @returns {Promise<JSX.Element>}
 */
export default async function CronicaPage({ searchParams }: PageProps) {
  // Closed first: before it opens, the route does not exist for anyone.
  if (!isCronicaOpen()) notFound();
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { p, demo } = await searchParams;
  const { t, locale } = await getServerTranslation();
  const i18n: CronicaI18n = { t, locale };

  const year =
    demo && process.env.NODE_ENV !== "production"
      ? await demoYear(demo)
      : await buildYear(session.user.id, YEAR, { t, locale });
  if (!year) notFound();

  const cards = screenList(year.player);
  const pages = Object.fromEntries(
    cards.map((card) => [
      card,
      <CronicaScreen
        key={card}
        card={card}
        list={cards}
        player={year.player}
        group={year.group}
        campaigns={year.campaigns}
        holidays={year.holidays}
        i18n={i18n}
      />,
    ]),
  );
  const pos = Number(p);

  return (
    <CronicaViewer
      cards={cards}
      pages={pages}
      year={YEAR}
      initialPos={Number.isInteger(pos) && pos > 0 ? pos : null}
      storageKey={`dmuster.cronica.${YEAR}.${demo ? `demo-${demo}` : session.user.id}`}
    />
  );
}
