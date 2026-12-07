import { campaignSubtitle } from "./campaignHeader";

// RW-15 · the line under a campaign's name: system · DM(s) · players, with no gendered wording.

const t = (key: string, options?: Record<string, unknown>) => (options ? `${key}${JSON.stringify(options)}` : key);

describe("campaignSubtitle", () => {
  it("joins the system, the DM and the number of players", () => {
    expect(campaignSubtitle({ systemName: "Pathfinder 2e", dms: [{ name: "Paola", isViewer: false }], playerCount: 6 }, t)).toBe(
      'Pathfinder 2e · campaigns.header.dms{"count":1,"names":"Paola"} · campaigns.header.players{"count":6}',
    );
  });

  it("marks the viewer among several DMs", () => {
    const line = campaignSubtitle(
      { systemName: "x", dms: [{ name: "Ana", isViewer: false }, { name: "Paola", isViewer: true }], playerCount: 0 },
      t,
    );
    expect(line).toContain('"count":2');
    expect(line).toContain("campaigns.header.you");
    expect(line).toContain("Ana, ");
  });

  it("says so when there is no system, and skips the DMs if there are none", () => {
    const line = campaignSubtitle({ systemName: null, dms: [], playerCount: 1 }, t);
    expect(line).toBe('campaigns.header.noSystem · campaigns.header.players{"count":1}');
  });
});
