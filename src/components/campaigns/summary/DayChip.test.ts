import { render } from "@/components/ui/kitTestSupport";
import DayChip from "./DayChip";

// RW-16 · a viable day: icon, day and word, linking to its month.

describe("DayChip", () => {
  it("links to the month and says the state with an icon and a word, not colour alone", () => {
    const html = render(DayChip, { label: "Sáb 12 dic", online: true, word: "Online", href: "/?month=2026-12" });
    expect(html).toContain('href="/?month=2026-12"');
    expect(html).toContain("<svg");
    expect(html).toContain("Sáb 12 dic");
    expect(html).toContain("Online");
    expect(html).toContain("bg-o-soft");
    expect(render(DayChip, { label: "x", online: false, word: "Sí", href: "/" })).toContain("bg-s-soft");
  });
});
