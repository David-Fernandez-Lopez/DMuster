import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// RW-09 · wood is structure, never content: not on buttons, not on cards. A class string that carries the
// wood must not also carry a button or a card surface, and only the pieces that may use wood do.

const SRC = join(__dirname, "..");
const MAY_USE_WOOD = [
  "components/ui/Wood", // Wood, WoodBar, WoodHeader, WoodFrame
  "components/ui/Panel.tsx", // the header of every panel (RW-12)
  "components/nav/", // the navigation bar (RW-14)
  "components/campaigns/CampaignHeader.tsx", // a campaign's header (RW-15)
  "app/(app)/campaigns/new/page.tsx", // the new campaign screen header (RW-19)
  "components/calendar/", // the calendar frame (RW-20)
  "app/(app)/availability/page.tsx", // the screen header (RW-22)
  "app/(app)/sessions/page.tsx", // the screen header (RW-23)
  "app/(app)/statistics/layout.tsx", // the section header (RW-28)
  "components/auth/AuthHeader.tsx", // the access screens' header (RW-27)
  "app/(auth)/invite/[token]/page.tsx", // the invitation's table card (RW-27)
  "app/(app)/profile/page.tsx", // the screen header (RW-26)
  "app/(app)/holidays/page.tsx", // the screen header (RW-25)
  "app/(app)/campaigns/(list)/page.tsx", // the screen header (RW-24)
  "app/dev/", // the showcase
];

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

describe("wood is structure only", () => {
  const files = walk(SRC).map((file) => ({ rel: relative(SRC, file), text: readFileSync(file, "utf8") }));

  it("is applied only by the pieces that may use it", () => {
    const users = files.filter(({ rel, text }) => /(?<![\w-])dm-wood(?![\w-])|<Wood(Bar|Header|Frame)?\b/.test(text) && !rel.startsWith("components/ui/Wood")).map(({ rel }) => rel);
    for (const rel of users) expect({ rel, allowed: MAY_USE_WOOD.some((prefix) => rel.startsWith(prefix)) }).toEqual({ rel, allowed: true });
  });

  it("never shares a class string with a button or a card surface", () => {
    const offenders: string[] = [];
    for (const { rel, text } of files) {
      for (const match of text.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
        const classes = match[1] ?? match[2] ?? "";
        if (/(?<![\w-])dm-wood(?![\w-])/.test(classes) && /\bbtn\b|bg-bg-elevated|bg-brand-soft/.test(classes)) offenders.push(`${rel}: ${classes}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
