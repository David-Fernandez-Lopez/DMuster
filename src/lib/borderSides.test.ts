import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// The theme names a colour `t` («tal vez»), `b` («ocupado») and `s` («sí»), so Tailwind's `border-t`, `border-b` and `border-s`
// set a side's width **and** paint the whole border in that colour (it beat `border-border`: amber lines in tables and menus).
// A side border is written with an explicit width instead: `border-t-[1px]`.

const SRC = join(__dirname, "..");

/**
 * Every `.ts` / `.tsx` under a folder, tests aside.
 *
 * @param {string} dir - Folder to walk.
 * @returns {string[]} The files.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === "generated" ? [] : walk(path);
    return /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) ? [path] : [];
  });
}

describe("side borders", () => {
  it("never use a class that is also a state colour", () => {
    const found = walk(SRC).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          /(^|[\s"'`:])border-(t|b|s)([\s"'`]|$)/.test(line) ? [`${relative(SRC, file)}:${index + 1}`] : [],
        ),
    );
    expect(found).toEqual([]);
  });
});
