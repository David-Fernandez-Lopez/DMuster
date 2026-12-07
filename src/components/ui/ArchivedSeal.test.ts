import ArchivedSeal from "./ArchivedSeal";
import { render } from "./kitTestSupport";

// RW-15 · the archived seal: a lock and the word.

describe("ArchivedSeal", () => {
  it("shows the lock and the word, not colour alone", () => {
    const html = render(ArchivedSeal, { label: "Archivada" });
    expect(html).toContain("<svg");
    expect(html).toContain("Archivada");
  });
});
