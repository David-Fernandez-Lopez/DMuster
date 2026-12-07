import CharacterCard from "./CharacterCard";
import { fakeT, render } from "@/components/ui/kitTestSupport";

// RW-16 · «Tu personaje»: the active character with its rolls, or the way to add one; nothing to press when read-only.

jest.mock("./CharacterButton", () => ({
  __esModule: true,
  default: ({ mode }: { mode: string }) => `[button ${mode}]`,
}));

jest.mock("./CharacterMenu", () => ({ __esModule: true, default: () => "[button menu]" }));

const base = {
  campaignId: "c1",
  campaignName: "Academia",
  viewer: { userId: "u1", name: "Ana" },
  unassigned: { critical: 0, fumble: 0 },
  criticals: 12,
  fumbles: 4,
  readOnly: false,
  locale: "es",
  t: fakeT,
};
const shallan = { id: "k1", name: "Shallan", concept: "Tejedora", status: "ACTIVE", startedAt: "2026-03-01T12:00:00Z" };
const velo = { id: "k0", name: "Velo", concept: null, status: "FALLEN", startedAt: "2025-01-01T12:00:00Z", epitaph: null };

const card = (props: object) => render(CharacterCard, { ...base, ...props } as never);

describe("CharacterCard", () => {
  it("shows the character, its criticals and fumbles, its menu, and the earlier ones", () => {
    const html = card({ characters: [shallan, velo] });
    expect(html).toContain("Shallan");
    expect(html).toContain("Tejedora");
    expect(html).toContain("characters.criticals");
    expect(html).toContain("&quot;count&quot;:12");
    expect(html).toContain("[button menu]");
    expect(html).toContain("characters.previous");
    expect(html).toContain("Velo");
  });

  it("offers to add one when there is none", () => {
    expect(card({ characters: [] })).toContain("[button create]");
  });

  it("has nothing to press when read-only", () => {
    expect(card({ characters: [shallan], readOnly: true })).not.toContain("[button");
    expect(card({ characters: [], readOnly: true })).not.toContain("[button");
  });
});
