/*
 * One-off migration of Tailwind's loose text sizes to the closed type scale of RW-07
 * (`text-title|section|name|card|body|ui|help|label|figure`, see globals.css).
 *
 *   npx tsx scripts/design/migrateTypeScale.ts            # dry run: prints what would change
 *   npx tsx scripts/design/migrateTypeScale.ts --apply    # rewrites the files
 *
 * Kept as a record of the mapping (and for a branch that still has old classes). A class is
 * rewritten wherever it appears in a class string, with any variant prefix kept
 * (`md:text-sm` → `md:text-ui`). Inside an `<h1>` the title role wins and inside an `<h2>` the
 * section role; everything else follows the size.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(__dirname, "../../src");
const APPLY = process.argv.includes("--apply");

/** Size class → role. */
const BY_SIZE: Record<string, string> = {
  "[9px]": "label",
  "[10px]": "label",
  "[11px]": "label",
  xs: "help",
  "[13px]": "help",
  sm: "ui",
  base: "body",
  "[15px]": "body",
  lg: "card",
  "[17px]": "card",
  xl: "name",
  "2xl": "section",
  "3xl": "title",
  "[22px]": "figure",
  "[26px]": "figure",
};

const CLASS = /(?<![\w-])((?:[a-z0-9[\]]+:)*)text-(xs|sm|base|lg|xl|2xl|3xl|\[(?:9|10|11|13|15|17|22|26)px\])(?![\w-])/g;

/**
 * Every `.tsx` file under a folder.
 *
 * @param {string} dir - Folder to walk.
 * @returns {string[]} The files.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === "__fixtures__" || entry === "generated" ? [] : walk(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

/**
 * The name of the JSX tag whose opening a position falls in, if any.
 *
 * @param {string} source - The file.
 * @param {number} index - A position in it.
 * @returns {string | null} The tag name, e.g. "h1".
 */
function tagAt(source: string, index: number): string | null {
  const open = source.lastIndexOf("<", index);
  const close = source.lastIndexOf(">", index);
  if (open < 0 || close > open) return null;
  return /^<([A-Za-z][\w.]*)/.exec(source.slice(open))?.[1] ?? null;
}

let files = 0;
let changes = 0;
const roles: Record<string, number> = {};
const review: string[] = [];

for (const file of walk(ROOT)) {
  const source = readFileSync(file, "utf8");
  const next = source.replace(CLASS, (match, variants: string, size: string, offset: number) => {
    const key = size.startsWith("[") ? size : size;
    let role = BY_SIZE[key];
    const tag = tagAt(source, offset);
    if (tag === "h1") role = "title";
    else if (tag === "h2") role = "section";
    else if (tag === "h3" && (key === "xl" || key === "2xl" || key === "3xl")) role = "name";
    if (!role) {
      review.push(`${relative(ROOT, file)}: ${match}`);
      return match;
    }
    if ((key === "2xl" || key === "3xl" || key === "xl") && tag !== "h1" && tag !== "h2" && tag !== "h3") {
      review.push(`${relative(ROOT, file)}: ${match} → text-${role} (not in a heading)`);
    }
    roles[role] = (roles[role] ?? 0) + 1;
    changes += 1;
    return `${variants}text-${role}`;
  });
  if (next !== source) {
    files += 1;
    if (APPLY) writeFileSync(file, next);
  }
}

console.log(`${APPLY ? "Rewrote" : "Would rewrite"} ${changes} classes in ${files} files.`);
console.log(Object.entries(roles).map(([role, n]) => `  text-${role}: ${n}`).join("\n"));
if (review.length) console.log(`\nTo review by hand (${review.length}):\n${review.map((r) => `  ${r}`).join("\n")}`);
