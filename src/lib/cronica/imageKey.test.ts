import { imageFileName, imageHash, imageScreen, staleImages } from "./imageKey";
import type { Card } from "./types";

const CARDS: Card[] = ["1", "nac", "2", "3", "12"];

describe("imageScreen", () => {
  it("reads a 1-based position of the viewer", () => {
    expect(imageScreen("1", CARDS, true)).toEqual({ card: "1", pos: 1 });
    expect(imageScreen("5", CARDS, true)).toEqual({ card: "12", pos: 5 });
  });

  it("gives the summary the last position, only to someone with games", () => {
    expect(imageScreen("resumen", CARDS, true)).toEqual({ card: "resumen", pos: 5 });
    expect(imageScreen("resumen", CARDS, false)).toBeNull();
  });

  it("refuses anything that is not a screen of this chronicle", () => {
    for (const p of [null, undefined, "", "0", "6", "-1", "1.5", "2e0", "abc", "999"]) {
      expect(imageScreen(p, CARDS, true)).toBeNull();
    }
  });
});

describe("imageHash", () => {
  const data = { player: { games: 41 } };

  it("is stable for the same inputs", () => {
    expect(imageHash(data, "2", "es")).toBe(imageHash({ player: { games: 41 } }, "2", "es"));
  });

  it("changes with the figures, the screen and the language", () => {
    const base = imageHash(data, "2", "es");
    expect(imageHash({ player: { games: 42 } }, "2", "es")).not.toBe(base);
    expect(imageHash(data, "3", "es")).not.toBe(base);
    expect(imageHash(data, "2", "en")).not.toBe(base);
  });
});

describe("cache files", () => {
  it("names a file by owner, screen, language and hash, with a safe owner", () => {
    expect(imageFileName("u1", "resumen", "es", "abc")).toEqual({ prefix: "u1.resumen.es.", name: "u1.resumen.es.abc.png" });
    expect(imageFileName("../x", "1", "en", "h").name).toBe("___x.1.en.h.png");
  });

  it("prunes only older versions of the same image", () => {
    const files = ["u1.2.es.old.png", "u1.2.es.new.png", "u1.2.en.old.png", "u1.12.es.old.png", "u2.2.es.old.png"];
    expect(staleImages(files, "u1.2.es.", "u1.2.es.new.png")).toEqual(["u1.2.es.old.png"]);
  });
});
