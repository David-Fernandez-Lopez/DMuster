// The Elder Futhark runes the app may draw: decorative shapes only, never writing, and always
// `aria-hidden` (see components/ui/Rune.tsx). Four are left out on purpose for their well-known
// political appropriation: sowilo, othala, algiz and tiwaz.
// Paths on a 10 × 16 grid, stroke 1.4 with round ends.
export const RUNES = {
  fehu: "M3 1V15M3 4.5L8 1.5M3 8.5L8 5.5",
  uruz: "M2.5 15V1L7.5 5V15",
  ansuz: "M3 1V15M3 1.5L7.5 4.5M3 5.5L7.5 8.5",
  raidho: "M3 1V15M3 1L7.5 4L3 7.5L7.5 15",
  kenaz: "M7.5 2L2.5 8L7.5 14",
  gebo: "M2 2L8 14M8 2L2 14",
  wunjo: "M3 1V15M3 1L7.5 4.5L3 8",
  hagalaz: "M2.5 1V15M7.5 1V15M2.5 6L7.5 10",
  naudiz: "M5 1V15M2.5 5.5L7.5 10.5",
  isa: "M5 1V15",
  jera: "M4.5 2.5L1.5 5.5L4.5 8.5M5.5 7.5L8.5 10.5L5.5 13.5",
  perthro: "M2.5 1V15M2.5 1L5 4L7.5 1M2.5 15L5 12L7.5 15",
  ehwaz: "M2 15V1L5 5L8 1V15",
  mannaz: "M2 15V1L8 7M8 15V1L2 7",
  laguz: "M3 1V15M3 1L7.5 5",
  ingwaz: "M5 2L8.5 8L5 14L1.5 8Z",
  dagaz: "M1.5 2L8.5 14V2L1.5 14Z",
  berkano: "M3 1V15M3 1L7.5 4.5L3 8L7.5 11.5L3 15",
} as const;

export type RuneName = keyof typeof RUNES;

/** Every allowed rune name, in the order above. */
export const RUNE_NAMES = Object.keys(RUNES) as RuneName[];
