import {
  archetypeScreen,
  epilogueScreen,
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
import ArchetypeScreen from "./ArchetypeScreen";
import CoverScreen from "./CoverScreen";
import DiceScreen from "./DiceScreen";
import EpilogueScreen from "./EpilogueScreen";
import FigureScreen from "./FigureScreen";
import MasterScreen from "./MasterScreen";
import PrologueScreen from "./PrologueScreen";
import SummaryScreen from "./SummaryScreen";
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
  /** The viewer's buttons on the epilogue (CR-07). */
  epilogueActions?: React.ReactNode;
}

/** Centre-column gap of the screens that do not use the default 14 px. */
const GAPS: Partial<Record<Card, number>> = { "1": 12, nac: 14, "5": 10, "8": 16, resumen: 12 };

/** Figure screens drawn by `FigureScreen` from `statScreen`. */
const FIGURE_CARDS: Card[] = ["2", "3", "6", "7", "9", "11"];

/**
 * One page of the chronicle: picks the screen for `card` and lays it on the
 * parchment page with its rubric and folio. The entry point the viewer (CR-07)
 * and the exported image (CR-08) use. Returns null for a screen the player has
 * no data for (dice or night without rolls, title without an archetype).
 *
 * @param {CronicaScreenProps} props
 * @returns {JSX.Element | null}
 */
export default function CronicaScreen({
  card,
  list,
  player,
  group,
  campaigns,
  holidays,
  i18n,
  epilogueActions,
}: CronicaScreenProps) {
  const year = group.year;
  let body: React.ReactNode = null;
  if (card === "1") body = <CoverScreen player={player} i18n={i18n} year={year} />;
  else if (card === "nac") body = <PrologueScreen i18n={i18n} year={year} />;
  else if (FIGURE_CARDS.includes(card) && (card !== "9" || player.night))
    body = (
      <FigureScreen card={card} playerId={player.id} screen={statScreen(card, player, { group, campaigns, i18n })} />
    );
  else if (card === "4") body = <MasterScreen screen={masterScreen(player, campaigns, i18n)} />;
  else if (card === "5")
    body = <YearMapScreen map={heatMap(player, { i18n, year, holidays })} preJoin={preJoinLabel(player, group, i18n)} i18n={i18n} />;
  else if (card === "8" && player.dice) body = <DiceScreen player={player} i18n={i18n} />;
  else if (card === "10") {
    const screen = archetypeScreen(player, i18n);
    body = screen ? <ArchetypeScreen screen={screen} /> : null;
  } else if (card === "12")
    body = (
      <EpilogueScreen player={player} screen={epilogueScreen(player, group, campaigns, i18n)} actions={epilogueActions} />
    );
  else if (card === "resumen" && player.games > 0) body = <SummaryScreen player={player} i18n={i18n} />;

  if (!body) return null;
  return (
    <CronicaPage card={card} rubric={rubricFor(card, list, i18n, year)} gap={GAPS[card]}>
      {body}
    </CronicaPage>
  );
}
