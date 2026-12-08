import { suggestTag } from "@/lib/campaignTag";

// RW-19 · the tag the new campaign form proposes.

describe("suggestTag", () => {
  it("takes the initials of the first two words that mean something, without accents", () => {
    expect(suggestTag("Tierras Vacías", [])).toBe("TV");
    expect(suggestTag("La orden del Fénix", [])).toBe("OF");
    expect(suggestTag("Álamo ébano", [])).toBe("AE");
  });

  it("takes the first two letters of a single word", () => {
    expect(suggestTag("Verkko", [])).toBe("VE");
  });

  it("moves along the name when another campaign has the tag", () => {
    expect(suggestTag("Verkko", ["ve"])).toBe("VR");
    expect(suggestTag("Tierras Vacías", ["TV"])).toBe("TI");
  });

  it("keeps the first choice when every candidate is taken, and says nothing for too short a name", () => {
    expect(suggestTag("Ab", ["AB"])).toBe("AB");
    expect(suggestTag("V", [])).toBe("");
    expect(suggestTag("¡!", [])).toBe("");
  });
});
