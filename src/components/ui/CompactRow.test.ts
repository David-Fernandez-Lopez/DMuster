import { createElement } from "react";

import CompactRow from "./CompactRow";
import { render } from "./kitTestSupport";

// RW-13 · CompactRow: a list item of leading · text · labels · action, with room for extra controls.

describe("CompactRow", () => {
  it("is a list item with every slot in order", () => {
    const html = render(CompactRow, {
      leading: createElement("i", null, "L"),
      title: "Title",
      subtitle: "Subtitle",
      tags: createElement("b", null, "T"),
      action: createElement("u", null, "A"),
      below: createElement("em", null, "B"),
    });
    expect(html.startsWith("<li")).toBe(true);
    const order = ["L", "Title", "Subtitle", ">T<", ">A<", ">B<"].map((part) => html.indexOf(part));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain("min-h-[44px]");
    expect(html).toContain("truncate");
  });

  it("marks a highlighted row and keeps its subtitle in full ink", () => {
    const html = render(CompactRow, { title: "Ana", subtitle: "Máster", highlight: true });
    expect(html).toContain('data-highlight="true"');
    expect(html).not.toContain("text-ink-muted");
    expect(render(CompactRow, { title: "Ana", subtitle: "Jugador" })).not.toContain("data-highlight");
  });

  it("leaves out the slots it is not given", () => {
    const html = render(CompactRow, { title: "Only" });
    expect(html).not.toContain("text-help");
  });
});
