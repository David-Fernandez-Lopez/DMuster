import { notFound } from "next/navigation";

import CronicaFrame from "@/components/cronica/CronicaFrame";
import CronicaPage from "@/components/cronica/CronicaPage";
import { Foot, Kick, Phrase, Word } from "@/components/cronica/CronicaText";
import IlluminatedNumber from "@/components/cronica/IlluminatedNumber";
import { getServerTranslation } from "@/i18n/server";
import { rubricFor, screenList, statScreen, type CronicaI18n } from "@/lib/cronica";
import { SAMPLE_CAMPAIGNS, SAMPLE_GROUP, SAMPLE_PLAYERS } from "@/lib/cronica/__fixtures__/samplePlayers";

/**
 * Development-only test page of the codex (CR-04): chapter «I · En la mesa»
 * with the illuminated number at 1, 2 and 3 digits, built from the handoff's
 * sample player, to compare with docs/cronica/capturas/1a-i-en-la-mesa.jpg.
 * Answers 404 in production: the chronicle does not exist there before CR-09.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function CronicaTestPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const { t, locale } = await getServerTranslation();
  const i18n: CronicaI18n = { t, locale };

  return (
    <main className="flex flex-wrap items-start justify-center gap-6 p-6">
      {[7, 41, 152].map((games) => {
        const player = { ...SAMPLE_PLAYERS.base, games };
        const list = screenList(player);
        const screen = statScreen("2", player, { group: SAMPLE_GROUP, campaigns: SAMPLE_CAMPAIGNS, i18n });
        const rubric = rubricFor("2", list, i18n);
        return (
          <section key={games} data-testid={`codex-${String(games).length}`}>
            <CronicaFrame
              pos={rubric.pos}
              total={rubric.total}
              title={t("cronica.frame.title", { year: 2026 })}
              positionLabel={t("cronica.frame.position", { pos: rubric.pos, total: rubric.total })}
              progressLabel={t("cronica.frame.progress")}
            >
              <CronicaPage card="2" rubric={rubric}>
                {screen.kicker ? <Kick>{screen.kicker}</Kick> : null}
                <IlluminatedNumber
                  value={screen.hero}
                  card="2"
                  playerId={player.id}
                  small={screen.small}
                  ariaLabel={screen.aria}
                />
                <Word>{screen.word}</Word>
                <Phrase parts={screen.phrase} />
                {screen.foot ? <Foot>{screen.foot}</Foot> : null}
              </CronicaPage>
            </CronicaFrame>
          </section>
        );
      })}
    </main>
  );
}
