# Design scripts

Tools for the design tokens of the rework (RW-06 colours, RW-07 type scale). They only read `src/app/globals.css` and print or draw; nothing
here touches the app or a database.

| Script | What it does |
|---|---|
| `searchStateTokens.ts` | Searches the v2 state tokens (`<state>-fill`, `crit`, `fumble` and their tints) for the default palette and each colour-blind palette, in both themes, and prints a CSS snippet per block. Paste the result into `globals.css`; `src/lib/colorVisionPalette.test.ts` holds the values afterwards |
| `migrateTypeScale.ts` | One-off migration (RW-07) of Tailwind's loose text sizes to the closed type scale. Dry run by default, `--apply` rewrites; kept as a record of the mapping |
| `migrateButtons.ts` | One-off migration (RW-10) of the `.btn` class strings to `Button` / `ButtonLink`. Dry run by default, `--apply` rewrites; dynamic class strings are listed for hand editing |
| `searchCampaignPalette.ts` | Extends the campaign palette (RW-36): keeps slots 0–11 fixed and searches the next ones (14, 16, 18 slots) for the default table and each colour-blind table, in both themes, printing the smallest ΔE per vision and prefix size; writes `artifacts/rw36/palette.json` |
| `campaignPaletteSheet.ts` | Draws the campaign palette review sheet (every slot as normal vision and the three simulations see it) into `artifacts/shots/rw36/` |
| `stateTokensSheet.ts` | Draws the review sheet the colour-blind players see before a change merges (critical, fumble and the state fills as normal vision and the three colour-blindness simulations see them) into `artifacts/shots/rw06/` |

```bash
npx tsx scripts/design/searchStateTokens.ts
npx tsx scripts/design/stateTokensSheet.ts [output.png]
```
