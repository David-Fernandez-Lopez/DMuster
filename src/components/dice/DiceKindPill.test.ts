import DiceKindPill from "./DiceKindPill";
import { render } from "@/components/ui/kitTestSupport";

// RW-18 · a critical and a fumble are told apart by icon and shape, not only by colour.

describe("DiceKindPill", () => {
  it("gives the fumble a dashed, hatched edge the critical does not have", () => {
    const critical = render(DiceKindPill, { kind: "CRITICAL" }, "3");
    const fumble = render(DiceKindPill, { kind: "FUMBLE" }, "3");
    expect(critical).not.toContain("border-dashed");
    expect(fumble).toContain("border-dashed");
    expect(fumble).toContain("repeating-linear-gradient");
    const path = (html: string) => html.slice(html.indexOf("<svg"), html.indexOf("</svg>"));
    expect(path(critical)).not.toBe(path(fumble));
  });

  it("is a 44 px button only when it does something", () => {
    expect(render(DiceKindPill, { kind: "CRITICAL" }, "3")).not.toContain("<button");
    const button = render(DiceKindPill, { kind: "CRITICAL", onClick: () => {}, "aria-label": "Anotar" }, "3");
    expect(button).toContain("<button");
    expect(button).toContain("min-h-[44px]");
    expect(button).toContain('aria-label="Anotar"');
  });
});
