import { cardSubtitle, nextLine } from "@/lib/campaignCard";

const t = (key: string, options?: Record<string, unknown>) => (options ? `${key}:${Object.values(options).join()}` : key);
const card = { systemName: "Pathfinder", isDm: false, playerCount: 4, masters: ["Diego"], characterName: "Lyra" };

describe("cardSubtitle", () => {
  it("gives a master the player count", () => {
    expect(cardSubtitle({ ...card, isDm: true }, t)).toBe("Pathfinder · campaigns.card.players:4");
  });

  it("gives a player the master and their character, or that they have none", () => {
    expect(cardSubtitle(card, t)).toBe("Pathfinder · sessions.masters:Diego · Lyra");
    expect(cardSubtitle({ ...card, systemName: null, characterName: null }, t)).toBe(
      "sessions.masters:Diego · campaigns.card.noCharacter",
    );
  });
});

describe("nextLine", () => {
  const session = { kind: "session" as const, date: "2026-12-12", startTime: "16:30", running: false };

  it("dates the next session, or says today and that it is running", () => {
    expect(nextLine(session, "2026-12-08", "es", t)).toBe("Sáb 12 dic · 16:30");
    expect(nextLine({ ...session, running: true }, "2026-12-12", "es", t)).toBe(
      "calendar.today · 16:30 · campaigns.card.running",
    );
  });

  it("counts viable days only when there are some", () => {
    expect(nextLine({ kind: "none", viableDays: 3 }, "2026-12-08", "es", t)).toBe(
      "campaigns.card.noDate · campaigns.card.viableDays:3",
    );
    expect(nextLine({ kind: "none", viableDays: 0 }, "2026-12-08", "es", t)).toBe("campaigns.card.noDate");
    expect(nextLine({ kind: "none", viableDays: null }, "2026-12-08", "es", t)).toBe("campaigns.card.noDate");
  });
});
