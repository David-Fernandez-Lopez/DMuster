import {
  heatMap,
  masterScreen,
  preJoinLabel,
  rubricFor,
  statScreen,
  type CampaignDirectory,
  type Card,
  type CronicaGroup,
  type CronicaI18n,
  type CronicaPlayer,
} from "@/lib/cronica";

import CronicaPage from "../CronicaPage";
import CoverScreen from "./CoverScreen";
import FigureScreen from "./FigureScreen";
import MasterScreen from "./MasterScreen";
import PrologueScreen from "./PrologueScreen";
import YearMapScreen from "./YearMapScreen";

export interface CronicaScreenProps {
  card: Card;
  /** The player's screens (`screenList`), for the rubric and folio. */
  list: Card[];
  player: CronicaPlayer;
  group: CronicaGroup;
  campaigns: CampaignDirectory;
  /** The year's holidays, "YYYY-MM-DD" (the year map). */
  holidays: string[];
  i18n: CronicaI18n;
}

/** Centre-column gap of the screens that do not use the default 14 px. */
const GAPS: Partial<Record<Card, number>> = { "1": 12, nac: 14, "5": 10 };

/**
 * One page of the chronicle: picks the screen for `card` and lays it on the
 * parchment page with its rubric and folio. The entry point the viewer (CR-07)
 * and the exported image (CR-08) use. Screens of CR-06 (`6`–`12`, summary)
 * render nothing yet.
 *
 * @param {CronicaScreenProps} props
 * @returns {JSX.Element | null}
 */
export default function CronicaScreen({ card, list, player, group, campaigns, holidays, i18n }: CronicaScreenProps) {
  const year = group.year;
  let body: React.ReactNode = null;
  if (card === "1") body = <CoverScreen player={player} i18n={i18n} year={year} />;
  else if (card === "nac") body = <PrologueScreen i18n={i18n} year={year} />;
  else if (card === "2" || card === "3")
    body = (
      <FigureScreen card={card} playerId={player.id} screen={statScreen(card, player, { group, campaigns, i18n })} />
    );
  else if (card === "4") body = <MasterScreen screen={masterScreen(player, campaigns, i18n)} />;
  else if (card === "5")
    body = <YearMapScreen map={heatMap(player, { i18n, year, holidays })} preJoin={preJoinLabel(player, i18n)} i18n={i18n} />;

  if (!body) return null;
  return (
    <CronicaPage card={card} rubric={rubricFor(card, list, i18n, year)} gap={GAPS[card]}>
      {body}
    </CronicaPage>
  );
}
