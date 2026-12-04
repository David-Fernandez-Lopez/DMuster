import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// RW-07 · the type scale is closed: the only sizes are the nine roles of globals.css
// (`text-title|section|name|card|body|ui|help|label|figure`). Tailwind's own sizes are removed
// from the theme, so a stray `text-sm` would silently produce nothing; this fails loudly instead.

const SRC = join(__dirname, "..");
const ROLES = ["title", "section", "name", "card", "body", "ui", "help", "label", "figure"];

/**
 * Every source file under a folder, except this test and generated code.
 *
 * @param {string} dir - Folder to walk.
 * @returns {string[]} The `.ts` and `.tsx` files.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === "generated" ? [] : walk(path);
    return /\.tsx?$/.test(entry) && entry !== "typeScale.test.ts" ? [path] : [];
  });
}

/** A Tailwind font-size class that is not one of the roles: an arbitrary `text-[…]` or a default size. */
const LOOSE = /(?<![\w-])(?:[a-z0-9[\]]+:)*text-(?:\[[^\]]*(?:px|rem|em)\]|xs|sm|base|lg|xl|[2-9]xl)(?![\w-])/g;

describe("the closed type scale", () => {
  it("has a utility for each of the nine roles in globals.css", () => {
    const css = readFileSync(join(SRC, "app/globals.css"), "utf8");
    for (const role of ROLES) expect(css).toContain(`--text-${role}: var(--fs-${role});`);
    expect(css).toContain("--text-*: initial;");
  });

  it("leaves no loose font size in the source", () => {
    const found: string[] = [];
    for (const file of walk(SRC)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          for (const match of line.matchAll(LOOSE)) found.push(`${relative(SRC, file)}:${index + 1} ${match[0]}`);
        });
    }
    expect(found).toEqual([]);
  });
});
