import { notFound, redirect } from "next/navigation";

import CronicaFrame from "@/components/cronica/CronicaFrame";
import { DmMark } from "@/components/cronica/CronicaText";
import styles from "@/components/cronica/cronica.module.css";
import CronicaScreen from "@/components/cronica/screens/CronicaScreen";
import { getServerTranslation } from "@/i18n/server";
import { auth } from "@/lib/auth";
import type { CronicaI18n } from "@/lib/cronica";
import { imageScreen } from "@/lib/cronica/imageKey";
import { isCronicaOpen } from "@/lib/cronica/opening";
import { CRONICA_YEAR, cronicaCards, demoVariant, loadCronicaForRequest } from "@/lib/cronica/request";

type PageProps = { searchParams: Promise<{ p?: string; demo?: string }> };

/**
 * The exported image of one screen (CR-08), `ctx="export"`: the same page as
 * the viewer, without the close button or the epilogue's buttons, with
 * "DMuster" and "{name} · 2026" in the footer. Headless Chromium photographs
 * it at 405 × 720 × 8/3 for `GET /api/cronica/2026/imagen`; it is linked from
 * nowhere. Only ever the signed-in user's own chronicle; 404 while closed.
 *
 * @param {PageProps} props - `?p=` (1-based screen or `resumen`) and, outside production, `?demo=`.
 * @returns {Promise<JSX.Element>}
 */
export default async function CronicaImagePage({ searchParams }: PageProps) {
  if (!isCronicaOpen()) notFound();
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { p, demo: rawDemo } = await searchParams;
  const { t, locale } = await getServerTranslation();
  const i18n: CronicaI18n = { t, locale };
  const year = await loadCronicaForRequest(session.user.id, demoVariant(rawDemo), { t, locale });
  if (!year) notFound();
  const { cards, hasSummary } = cronicaCards(year);
  const screen = imageScreen(p, cards, hasSummary);
  if (!screen) notFound();
  const total = cards.length;

  return (
    <div className={styles.exportStage} data-export-ready="">
      <CronicaFrame
        pos={screen.pos}
        total={total}
        title={t("cronica.frame.title", { year: CRONICA_YEAR })}
        positionLabel={t("cronica.frame.position", { pos: screen.pos, total })}
        progressLabel={t("cronica.frame.progress")}
        footer={
          <>
            <DmMark className={styles.imageMark} />
            <span className={styles.imageName}>
              {t("cronica.frame.imageFooter", { name: year.player.name, year: CRONICA_YEAR })}
            </span>
          </>
        }
      >
        <CronicaScreen
          card={screen.card}
          list={cards}
          player={year.player}
          group={year.group}
          campaigns={year.campaigns}
          holidays={year.holidays}
          i18n={i18n}
        />
      </CronicaFrame>
    </div>
  );
}
