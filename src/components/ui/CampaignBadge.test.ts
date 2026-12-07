import CampaignBadge from "./CampaignBadge";
import { render } from "./kitTestSupport";

// RW-13 · CampaignBadge: circle and pill, the tag always the label, an optional state icon.

describe("CampaignBadge", () => {
  it("draws the circle at 40 px with a ring and a tint of the campaign's colour", () => {
    const html = render(CampaignBadge, { tag: "ac", colorSlot: 2, shape: "circle" });
    expect(html).toContain("h-10 w-10");
    expect(html).toContain("border-2");
    expect(html).toContain("color-mix(in oklch");
    expect(html).toContain("35%");
    expect(html).toContain(">ac<");
  });

  it("has a smaller circle", () => {
    expect(render(CampaignBadge, { tag: "AC", colorSlot: 0, shape: "circle", size: "sm" })).toContain("h-7 w-7");
  });

  it("draws the pill with a dot of the colour and the tag", () => {
    const html = render(CampaignBadge, { tag: "OR", colorSlot: 1 });
    expect(html).toContain("rounded-full");
    expect(html).toContain("h-2 w-2");
    expect(html).toContain(">OR<");
  });

  it("adds a state icon next to the tag (colour is never the only signal)", () => {
    expect(render(CampaignBadge, { tag: "OR", colorSlot: 1, status: "S" })).toContain("<svg");
    expect(render(CampaignBadge, { tag: "OR", colorSlot: 1 })).not.toContain("<svg");
  });

  it("is decorative unless it is the only label", () => {
    expect(render(CampaignBadge, { tag: "OR", colorSlot: 1 })).toContain('aria-hidden="true"');
    expect(render(CampaignBadge, { tag: "OR", colorSlot: 1, labelled: true })).not.toMatch(/<span[^>]*rounded-full border border-border[^>]*aria-hidden/);
  });
});
