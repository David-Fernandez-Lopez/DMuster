import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// RW-10 · buttons come from `Button`, `ButtonLink` and `StatusChoice`: no `.btn` / `.btn-…` class is left in
// the app's code (the Crónica's CSS-module `styles.btn` is its own), and no button sets white text.

const SRC = join(__dirname, "..");

/**
 * Every `.tsx` under a folder.
 *
 * @param {string} dir - Folder to walk.
 * @returns {string[]} The files.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === "generated" ? [] : walk(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

describe("buttons", () => {
  const files = walk(SRC).map((file) => ({ rel: relative(SRC, file), text: readFileSync(file, "utf8") }));
  const app = files.filter(({ rel }) => !rel.startsWith("components/cronica") && !rel.startsWith("app/cronica"));

  it("uses no .btn class any more", () => {
    const found: string[] = [];
    for (const { rel, text } of app) {
      text.split("\n").forEach((line, index) => {
        if (/^\s*(\*|\/\/)/.test(line)) return;
        if (/(?<![\w.-])btn(?:-[a-z]+)*(?![\w-])/.test(line.replace(/styles\.btn\w*/g, ""))) found.push(`${rel}:${index + 1}`);
      });
    }
    expect(found).toEqual([]);
  });

  it("sets no white text on a button", () => {
    const found = app.filter(({ text }) => /\bdm-btn\b[^"`']*\btext-white\b|\btext-white\b[^"`']*\bdm-btn\b/.test(text)).map(({ rel }) => rel);
    expect(found).toEqual([]);
  });

  it("defines the old classes nowhere in the stylesheet", () => {
    const css = readFileSync(join(SRC, "app/globals.css"), "utf8");
    expect(css).not.toMatch(/\.btn(?:-[a-z]+)?\s*[{,:[\s]/);
    expect(css).not.toContain("--btn-fill");
  });
});
