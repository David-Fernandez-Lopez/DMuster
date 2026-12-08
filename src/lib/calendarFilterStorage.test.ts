import { DEFAULT_VIABILITIES, parseStoredSelection } from "@/lib/calendarFilterStorage";

describe("parseStoredSelection — viability tiers", () => {
  it("shows all tiers but «No» until the user says otherwise, ignoring the old exclusions", () => {
    for (const raw of [null, '{"viabilities":["N"]}', "{not json"]) {
      expect([...parseStoredSelection(raw, [], []).viabilities]).toEqual([...DEFAULT_VIABILITIES]);
    }
  });

  it("keeps what the user chose to see", () => {
    expect([...parseStoredSelection('{"shownViabilities":["T","N"]}', [], []).viabilities]).toEqual(["T", "N"]);
  });
});

describe("parseStoredSelection — other campaigns' sessions", () => {
  it("shows them when nothing is stored", () => {
    expect(parseStoredSelection(null, [], []).showForeignSessions).toBe(true);
  });

  it("shows them for a selection saved before the toggle existed", () => {
    const selection = parseStoredSelection(
      '{"campaigns":[],"masters":[],"viabilities":["N"]}',
      [],
      [],
    );

    expect(selection.showForeignSessions).toBe(true);
  });

  it("hides them only when the user turned them off", () => {
    const selection = parseStoredSelection('{"hideForeignSessions":true}', [], []);

    expect(selection.showForeignSessions).toBe(false);
  });

  it("ignores a hide flag that is not exactly true", () => {
    const selection = parseStoredSelection('{"hideForeignSessions":"yes"}', [], []);

    expect(selection.showForeignSessions).toBe(true);
  });
});
