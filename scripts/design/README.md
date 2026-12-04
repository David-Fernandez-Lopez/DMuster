# Design scripts

Tools for the colour tokens of the rework (RW-06). They only read `src/app/globals.css` and print or draw; nothing
here touches the app or a database.

| Script | What it does |
|---|---|
| `searchStateTokens.ts` | Searches the v2 state tokens (`<state>-fill`, `crit`, `fumble` and their tints) for the default palette and each colour-blind palette, in both themes, and prints a CSS snippet per block. Paste the result into `globals.css`; `src/lib/colorVisionPalette.test.ts` holds the values afterwards |
| `stateTokensSheet.ts` | Draws the review sheet the colour-blind players see before a change merges (critical, fumble and the state fills as normal vision and the three colour-blindness simulations see them) into `artifacts/shots/rw06/` |

```bash
npx tsx scripts/design/searchStateTokens.ts
npx tsx scripts/design/stateTokensSheet.ts [output.png]
```
