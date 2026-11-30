// Generates src/lib/cronica/__fixtures__/reference.json: the output of every function of the
// Crónica V3 reference logic (docs/cronica/handoff-v3/cronica-data.js) for the 7 sample players.
// The TypeScript port (src/lib/cronica) is tested against this file, so the tests never need
// docs/ (which is local and gitignored). Re-run only if the handoff's reference logic changes:
//
//   node scripts/cronica/generate-reference.mjs
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const source = path.join(root, "docs/cronica/handoff-v3/cronica-data.js");
const target = path.join(root, "src/lib/cronica/__fixtures__/reference.json");

// The reference file uses `export` without "type": "module"; copy it as .mjs to import it.
const dir = mkdtempSync(path.join(tmpdir(), "cronica-ref-"));
const copy = path.join(dir, "cronica-data.mjs");
writeFileSync(copy, readFileSync(source));
const ref = await import(pathToFileURL(copy).href);
rmSync(dir, { recursive: true, force: true });

const CARDS = ["1", "nac", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
const STAT_CARDS = ["2", "3", "6", "7", "9", "11", "12"];

const players = {};
for (const [key, p] of Object.entries(ref.SAMPLE_PLAYERS)) {
  const list = ref.screenList(p);
  const out = {
    screenList: list,
    screenListNotFirstYear: ref.screenList(p, { firstYear: false }),
    rubrics: Object.fromEntries([...list, "resumen"].map((card) => [card, ref.rubricFor(card, list)])),
    stats: {},
    coverLine: ref.coverLine(p),
    nameSize: ref.nameSize(p.name),
    summarySheet: p.games > 0 ? ref.summarySheet(p) : null,
    heatMap: p.games > 0 ? ref.heatMap(p) : null,
    diceScreen: p.dice ? ref.diceScreen(p) : null,
    archetype: p.arch ? { title: ref.archetypeTitle(p.arch, p.g), size: ref.archSize(ref.archetypeTitle(p.arch, p.g)) } : null,
  };
  for (const card of STAT_CARDS) {
    if (card === "9" && !p.night) continue;
    if (card === "3" && p.games === 0) continue;
    if (card === "7" && (!p.mates || p.mates.length === 0)) continue;
    out.stats[card] = ref.statScreen(card, p, { variantKey: key });
  }
  players[key] = out;
}

const archetypeTitles = Object.fromEntries(
  ref.ARCHETYPES.map((key) => [key, { f: ref.archetypeTitle(key, "f"), m: ref.archetypeTitle(key, "m") }]),
);
const textures = Object.fromEntries(
  [...CARDS, "resumen"].flatMap((card) => ["", "base", "mitad", "u-123"].map((v) => [`${card}|${v}`, ref.textureFor(card, v)])),
);
const stains = Object.fromEntries([...CARDS, "resumen"].map((card) => [card, ref.stainsFor(card)]));
const illum = Object.fromEntries(
  [1, 7, 41, 152, 1000].flatMap((v) => [false, true].map((small) => [`${v}|${small}`, ref.illumSize(v, small)])),
);
const sizes = {
  names: Object.fromEntries(["Bea", "Lucía", "Marcos", "Valentina", "Maximiliano"].map((n) => [n, ref.nameSize(n)])),
  arch: Object.fromEntries(Object.values(archetypeTitles).flatMap((t) => [t.f, t.m]).map((n) => [n, ref.archSize(n)])),
};

writeFileSync(
  target,
  JSON.stringify({ archetypes: ref.ARCHETYPES, archetypeTitles, players, textures, stains, illum, sizes }, null, 2) + "\n",
);
console.log(`[CRONICA/REFERENCE] Wrote ${path.relative(root, target)} (${Object.keys(players).length} players).`);
