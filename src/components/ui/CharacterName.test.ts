import CharacterName from "./CharacterName";
import { render } from "./kitTestSupport";

// RW-13 · CharacterName: player/character pair in the order the screen needs, with retired and fallen marked.

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe("CharacterName", () => {
  it("table: character first, player under", () => {
    const html = render(CharacterName, { context: "table", playerName: "Ana", character: { name: "Shallan" } });
    expect(html.indexOf("Shallan")).toBeLessThan(html.indexOf("Ana"));
  });

  it("table: «PNJ» for a DM, the bare name for a player without a character", () => {
    expect(render(CharacterName, { context: "table", playerName: "Paola", isDm: true })).toContain("characters.npc");
    const bare = render(CharacterName, { context: "table", playerName: "Marcos" });
    expect(bare).toContain("Marcos");
    expect(bare).not.toContain("characters.npc");
  });

  it("organisation: player first, character and concept under, a hint when there is none", () => {
    const html = render(CharacterName, { context: "organisation", playerName: "Ana", character: { name: "Shallan", concept: "Tejedora" } });
    expect(html.indexOf("Ana")).toBeLessThan(html.indexOf("Shallan"));
    expect(html.replace(/<!-- -->/g, "")).toContain("Shallan · Tejedora");
    expect(render(CharacterName, { context: "organisation", playerName: "Marcos" })).toContain("characters.noneOther");
    expect(render(CharacterName, { context: "organisation", playerName: "Paola", isDm: true })).not.toContain("characters.noneOther");
  });

  it("renders the character line without React key warnings", () => {
    const warn = jest.spyOn(console, "error").mockImplementation(() => {});
    render(CharacterName, { context: "organisation", playerName: "Ana", character: { name: "Shallan", concept: "Tejedora" } });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("marks a retired or fallen character with an icon and a word, never colour alone", () => {
    for (const status of ["RETIRED", "FALLEN"] as const) {
      const html = render(CharacterName, { context: "table", playerName: "Ana", character: { name: "Shallan", status } });
      expect(html).toContain("<svg");
      expect(html).toContain(`characters.status.${status}`);
      expect(html).toContain("sr-only");
    }
    expect(render(CharacterName, { context: "table", playerName: "Ana", character: { name: "Shallan", status: "ACTIVE" } })).not.toContain("<svg");
  });

  it("passes the class names through", () => {
    const html = render(CharacterName, { context: "table", playerName: "Ana", character: { name: "Shallan" }, className: "first", playerClassName: "second" });
    expect(html).toContain("first");
    expect(html).toContain("second");
  });
});
