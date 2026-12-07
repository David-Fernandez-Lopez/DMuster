import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// RW-13 · the acceptance of the kit, as code: every piece is used by a real screen (the /dev showcase and tests do not
// count), and the pieces it replaced are gone.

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

const files = walk(SRC).map((file) => ({ rel: relative(SRC, file), text: readFileSync(file, "utf8") }));

/** Files that count as a screen using a piece: not the piece itself, other pieces of the kit, the showcase or tests. */
const screens = files.filter(
  ({ rel }) => !rel.startsWith("components/ui/") && !rel.startsWith("app/dev/") && !/\.test\.tsx?$/.test(rel),
);

/** Each piece, and how a file imports it. */
const KIT = [
  "CampaignBadge",
  "Avatar",
  "CharacterName",
  "CompactRow",
  "SessionSeal",
  "Switch",
  "Stepper",
  "AutoTextarea",
  "InfoTip",
  "Tabs",
  "SegmentedControl",
  "EmptyState",
  "Skeleton",
];

describe("the shared kit", () => {
  it.each(KIT)("%s exists and is imported by a screen", (piece) => {
    expect(existsSync(join(SRC, "components/ui", `${piece}.tsx`))).toBe(true);
    const users = screens.filter(({ text }) => new RegExp(`from "@/components/ui/${piece}"`).test(text));
    expect(users.map(({ rel }) => rel)).not.toEqual([]);
  });

  it("each piece has its render test", () => {
    const missing = KIT.filter((piece) => !existsSync(join(SRC, "components/ui", `${piece}.test.ts`)) && piece !== "Skeleton");
    expect(missing).toEqual([]);
    expect(existsSync(join(SRC, "components/ui/Skeleton.test.ts"))).toBe(true);
  });
});

describe("the pieces it replaced", () => {
  it.each([
    "components/characters/TableName.tsx",
    "components/statistics/StatisticsTabs.tsx",
    "components/statistics/EmptyState.tsx",
    "components/availability/ResponderFilter.tsx",
    "components/dice/DiceViewToggle.tsx",
    "components/campaigns/CampaignBadge.tsx",
  ])("%s is gone", (rel) => {
    expect(existsSync(join(SRC, rel))).toBe(false);
  });

  it.each(["CampaignChip", "ConfirmedBadgeIcon", "TableName", "StatisticsTabs", "ResponderFilter", "DiceViewToggle"])(
    "nothing mentions %s any more",
    (name) => {
      const found = files.filter(({ rel, text }) => rel !== "lib/uiKit.test.ts" && new RegExp(`\\b${name}\\b`).test(text));
      expect(found.map(({ rel }) => rel)).toEqual([]);
    },
  );

  it("builds no circle of initials by hand any more", () => {
    const found = screens
      .filter(({ text }) => /rounded-full bg-brand-soft[^"]*(uppercase|font-extrabold)[^"]*text-brand/.test(text))
      .map(({ rel }) => rel);
    expect(found).toEqual([]);
  });

  it("builds no animate-pulse block outside Skeleton", () => {
    expect(screens.filter(({ text }) => /animate-pulse/.test(text)).map(({ rel }) => rel)).toEqual([]);
  });
});
