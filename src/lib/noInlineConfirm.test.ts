import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// RW-11 · destructive actions confirm through `ConfirmDialog`, never with a two-step row inside the card.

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

/**
 * Inline confirmations that RW-11 leaves for the tickets that rework their screens: deleting a roll entry
 * becomes an Undo toast (RW-12 / RW-18) and deleting an arc moves to the campaign's Ajustes (RW-19).
 */
const LEFT_FOR_LATER = new Set(["components/dice/DiceEventItemActions.tsx", "components/campaigns/ArcManager.tsx"]);

describe("destructive actions", () => {
  const files = walk(SRC).map((file) => ({ rel: relative(SRC, file), text: readFileSync(file, "utf8") }));
  const app = files.filter(({ rel }) => !rel.startsWith("components/cronica") && !rel.startsWith("app/cronica"));

  it("keeps no inline two-step confirmation (a `confirming` state)", () => {
    const found = app
      .filter(({ rel }) => !LEFT_FOR_LATER.has(rel))
      .filter(({ text }) => /\[confirming,\s*setConfirming\]|setConfirming\(/.test(text))
      .map(({ rel }) => rel);
    expect(found).toEqual([]);
  });

  it("opens every dangerSolid button from a dialog, never inline on a card", () => {
    const found = app
      .filter(({ rel }) => !rel.startsWith("components/ui/") && !LEFT_FOR_LATER.has(rel))
      .filter(({ text }) => /variant="dangerSolid"/.test(text) && !/ConfirmDialog/.test(text))
      .map(({ rel }) => rel);
    expect(found).toEqual([]);
  });

  it("routes each listed action through ConfirmDialog", () => {
    const listed = [
      "components/campaigns/CampaignMenu.tsx",
      "components/campaigns/ArchiveCampaignButton.tsx",
      "components/campaigns/PlayerMenu.tsx",
      "components/holidays/RemoveHolidayButton.tsx",
      "components/profile/InvitationMenu.tsx",
      "components/profile/CalendarFeedSection.tsx",
      "components/profile/CloseAllSessionsButton.tsx",
      "components/sessions/CancelSessionMenu.tsx",
      "components/sessions/ForceSessionMenu.tsx",
    ];
    for (const rel of listed) {
      const file = files.find((f) => f.rel === rel);
      expect(file?.text).toContain("ConfirmDialog");
    }
  });
});
