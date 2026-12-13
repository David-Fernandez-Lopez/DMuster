import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// RW-12 · one panel and one toast: no hand-made overlay is left, and every entry animation has a reduced-motion fade.

const SRC = join(__dirname, "..");

/**
 * Every `.ts` / `.tsx` under a folder.
 *
 * @param {string} dir - Folder to walk.
 * @returns {string[]} The files.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === "generated" ? [] : walk(path);
    return /\.tsx?$/.test(path) ? [path] : [];
  });
}

describe("overlays", () => {
  const files = walk(SRC).map((file) => ({ rel: relative(SRC, file), text: readFileSync(file, "utf8") }));

  it("keeps the hand-made `fixed inset-0 z-[5]` overlay only inside Panel", () => {
    const found = files
      .filter(({ rel }) => !rel.endsWith(".test.ts") && !rel.startsWith("components/cronica"))
      .filter(({ text }) => /fixed inset-0[^"]*z-\[5\]/.test(text))
      .map(({ rel }) => rel);
    expect(found).toEqual(["components/ui/Panel.tsx"]);
  });

  it("has no FiltersModal left", () => {
    const found = files
      .filter(({ rel }) => rel !== "lib/panelClasses.test.ts")
      .filter(({ text }) => /\bFiltersModal\b/.test(text))
      .map(({ rel }) => rel);
    expect(found).toEqual([]);
  });
});

describe("animations", () => {
  const css = readFileSync(join(SRC, "app/globals.css"), "utf8");

  it("keeps every panel and toast animation within 150–250 ms", () => {
    // Entrances only: the fairy's own loops (`dm-fairy-*`: flap, glow, the «!» of FA-02) are ambient, not entrances.
    const durations = [...css.matchAll(/animation:\s*dm-(?!fairy-)[\w-]+\s+(\d+)ms/g)].map((m) => Number(m[1]));
    expect(durations.length).toBeGreaterThanOrEqual(4);
    for (const ms of durations) {
      expect(ms).toBeGreaterThanOrEqual(150);
      expect(ms).toBeLessThanOrEqual(250);
    }
  });

  it("swaps each of them for a plain fade under prefers-reduced-motion", () => {
    const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([^}]*\{[^}]*\})*[^}]*\}/.exec(css.slice(css.indexOf("dm-panel-overlay")));
    expect(reduced).not.toBeNull();
    const block = reduced![0];
    for (const cls of [".dm-panel-overlay", ".dm-panel-box", ".dm-toast"]) {
      expect(block).toContain(cls);
    }
    expect(block).toContain("animation: dm-fade-in 150ms");
  });
});
