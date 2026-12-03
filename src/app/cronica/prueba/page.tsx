import { notFound } from "next/navigation";

import CronicaFrame from "@/components/cronica/CronicaFrame";
import CronicaPage from "@/components/cronica/CronicaPage";
import { DmMark } from "@/components/cronica/CronicaText";
import styles from "@/components/cronica/cronica.module.css";
import CronicaScreen from "@/components/cronica/screens/CronicaScreen";
import FigureScreen from "@/components/cronica/screens/FigureScreen";
import { getServerTranslation } from "@/i18n/server";
import { rubricFor, screenList, statScreen, type Card, type CronicaI18n } from "@/lib/cronica";
import {
  SAMPLE_CAMPAIGNS,
  SAMPLE_GROUP,
  SAMPLE_HOLIDAYS,
  SAMPLE_PLAYERS,
} from "@/lib/cronica/__fixtures__/samplePlayers";

/**
 * Development-only test page of the chronicle, to compare each screen with the
 * prototype's captures in docs/cronica/capturas/:
 * - `?v=<variant>` (base, empate, nomaster, pocas, mitad, sindados, cero): every
 *   screen of that sample player, each in its 405 × 720 frame, and the summary
 *   with the exported image's footer;
 * - `?v=capitulares`: chapter I with the capital at 1, 2 and 3 digits (CR-04).
 * Answers 404 in production: the chronicle does not exist there before CR-09.
 *
 * `?lang=es|en` forces the language (to check the English fit without a profile).
 *
 * @param {{ searchParams: Promise<{ v?: string; lang?: string }> }} props
 * @returns {Promise<JSX.Element>}
 */
export default async function CronicaTestPage({ searchParams }: { searchParams: Promise<{ v?: string; lang?: string }> }) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const { v = "base", lang } = await searchParams;
  const { t, locale } = await getServerTranslation(lang === "en" || lang === "es" ? lang : undefined);
  const i18n: CronicaI18n = { t, locale };
  const frame = (pos: number, total: number) => ({
    pos,
    total,
    title: t("cronica.frame.title", { year: SAMPLE_GROUP.year }),
    positionLabel: t("cronica.frame.position", { pos, total }),
    progressLabel: t("cronica.frame.progress"),
  });

  if (v === "capitulares") {
    return (
      <main className="flex flex-wrap items-start justify-center gap-6 p-6">
        {[7, 41, 152].map((games) => {
          const player = { ...SAMPLE_PLAYERS.base, games };
          const rubric = rubricFor("2", screenList(player), i18n);
          return (
            <section key={games} data-testid={`codex-${String(games).length}`}>
              <CronicaFrame {...frame(rubric.pos, rubric.total)}>
                <CronicaPage card="2" rubric={rubric}>
                  <FigureScreen
                    card="2"
                    playerId={player.id}
                    screen={statScreen("2", player, { group: SAMPLE_GROUP, campaigns: SAMPLE_CAMPAIGNS, i18n })}
                  />
                </CronicaPage>
              </CronicaFrame>
            </section>
          );
        })}
      </main>
    );
  }

  const player = SAMPLE_PLAYERS[v];
  if (!player) notFound();
  const list = screenList(player);
  const cards: Card[] = player.games > 0 ? [...list, "resumen"] : list;

  return (
    <main className="flex flex-wrap items-start justify-center gap-6 p-6">
      {cards.map((card) => (
          <section key={card} data-testid={`card-${card}`}>
            <CronicaFrame
              {...frame(card === "resumen" ? list.length : list.indexOf(card) + 1, list.length)}
              footer={
                card === "resumen" ? (
                  <>
                    <DmMark className={styles.imageMark} />
                    <span className={styles.imageName}>
                      {t("cronica.frame.imageFooter", { name: player.name, year: SAMPLE_GROUP.year })}
                    </span>
                  </>
                ) : undefined
              }
            >
              <CronicaScreen
                card={card}
                list={list}
                player={player}
                group={SAMPLE_GROUP}
                campaigns={SAMPLE_CAMPAIGNS}
                holidays={SAMPLE_HOLIDAYS}
                i18n={i18n}
              />
            </CronicaFrame>
          </section>
        ))}
    </main>
  );
}
