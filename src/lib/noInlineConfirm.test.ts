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

describe("destructive actions", () => {
  const files = walk(SRC).map((file) => ({ rel: relative(SRC, file), text: readFileSync(file, "utf8") }));
  const app = files.filter(({ rel }) => !rel.startsWith("components/cronica") && !rel.startsWith("app/cronica"));

  it("keeps no inline two-step confirmation (a `confirming` state)", () => {
    const found = app
      .filter(({ text }) => /\[confirming,\s*setConfirming\]|setConfirming\(/.test(text))
      .map(({ rel }) => rel);
    expect(found).toEqual([]);
  });

  it("opens every dangerSolid button from a dialog, never inline on a card", () => {
    const found = app
      .filter(({ rel }) => !rel.startsWith("components/ui/"))
      .filter(({ text }) => /variant="dangerSolid"/.test(text) && !/ConfirmDialog/.test(text))
      .map(({ rel }) => rel);
    expect(found).toEqual([]);
  });

  it("routes each listed action through ConfirmDialog", () => {
    const listed = [
      "components/campaigns/ArcManager.tsx",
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
