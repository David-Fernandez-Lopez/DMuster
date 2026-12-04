import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// RW-08 · no character is used as an icon: ticks, crosses, arrows, chevrons, the ⋯ and the ☰ are
// drawn with `Icon` (lucide-react or our own set). The Crónica's own screens and viewer have their
// own self-contained style («Siguiente →» is the prototype's text) and are not part of the app's icons.

const SRC = join(__dirname, "..");
const ICON_CHARS = /[✓✔✕✖×⋯▭☰‹›←→−▾▸▼▲]/;
const SKIPPED = ["components/cronica", "app/cronica", "generated"];

/**
 * Every `.tsx` under a folder, apart from the skipped ones.
 *
 * @param {string} dir - Folder to walk.
 * @returns {string[]} The files.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (SKIPPED.some((skip) => relative(SRC, path).startsWith(skip))) return [];
    if (statSync(path).isDirectory()) return walk(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

it("uses no character as an icon", () => {
  const found: string[] = [];
  for (const file of walk(SRC)) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, index) => {
        // Comments may name a character; only code and strings count.
        const code = line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
        if (/^\s*\*/.test(line)) return;
        const match = ICON_CHARS.exec(code);
        if (match) found.push(`${relative(SRC, file)}:${index + 1} ${match[0]}`);
      });
  }
  expect(found).toEqual([]);
});
