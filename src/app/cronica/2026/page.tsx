import { notFound, redirect } from "next/navigation";

import CronicaViewer from "@/components/cronica/CronicaViewerClient";
import EpilogueActions from "@/components/cronica/EpilogueActions";
import CronicaScreen from "@/components/cronica/screens/CronicaScreen";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import type { CronicaI18n } from "@/lib/cronica";
import { isCronicaOpen } from "@/lib/cronica/opening";
import { CRONICA_YEAR, cronicaCards, cronicaOwner, demoVariant, loadCronicaForRequest } from "@/lib/cronica/request";

type PageProps = { searchParams: Promise<{ p?: string; demo?: string }> };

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

  const { p, demo: rawDemo } = await searchParams;
  const demo = demoVariant(rawDemo);
  const { t, locale } = await getServerTranslation();
  const i18n: CronicaI18n = { t, locale };

  const year = await loadCronicaForRequest(session.user.id, demo, { t, locale });
  if (!year) notFound();

  const { cards, hasSummary } = cronicaCards(year);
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
        epilogueActions={<EpilogueActions />}
      />,
    ]),
  );
  const pos = Number(p);

  return (
    <CronicaViewer
      cards={cards}
      pages={pages}
      year={CRONICA_YEAR}
      initialPos={Number.isInteger(pos) && pos > 0 ? pos : null}
      storageKey={`dmuster.cronica.${CRONICA_YEAR}.${cronicaOwner(session.user.id, demo)}`}
      hasSummary={hasSummary}
      demo={demo}
    />
  );
}
