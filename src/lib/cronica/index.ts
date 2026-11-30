// Crónica 2026 V3 "Códice iluminado": the screens' logic, ported from the handoff's
// cronica-data.js. Pure: no database (CR-03 builds the `CronicaPlayer`), no components.
export * from "./types";
export * from "./visuals";
export {
  coverLine,
  masterScreen,
  preJoinLabel,
  rubricFor,
  screenList,
  statScreen,
  type CampaignBar,
  type MasterScreen,
  type Rubric,
  type StatScreen,
} from "./screens";
export { archetypeTitle, diceScreen, heatMap, summarySheet, type HeatCell, type HeatMap, type SummaryCell } from "./yearSheets";
export {
  archetypeScreen,
  diceLines,
  epilogueScreen,
  summaryCells,
  type ArchetypeScreen,
  type EpilogueScreen,
  type SummaryDrawCell,
} from "./lastScreens";
