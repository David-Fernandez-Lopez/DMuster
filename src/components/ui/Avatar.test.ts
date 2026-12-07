import Avatar from "./Avatar";
import { render } from "./kitTestSupport";

// RW-13 · Avatar: the initial on brand-soft, decorative, never a chosen colour.

describe("Avatar", () => {
  it("shows the capitalised first letter of the name and is decorative", () => {
    const html = render(Avatar, { name: "  ángel" });
    expect(html).toContain(">Á<");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("bg-brand-soft");
    expect(html).not.toContain("style=");
  });

  it("takes a mark instead of an initial", () => {
    expect(render(Avatar, { mark: "=" })).toContain(">=<");
  });

  it("has four sizes", () => {
    expect(render(Avatar, { name: "A", size: "xs" })).toContain("h-5 w-5");
    expect(render(Avatar, { name: "A", size: "sm" })).toContain("h-7 w-7");
    expect(render(Avatar, { name: "A", size: "md" })).toContain("h-9 w-9");
    expect(render(Avatar, { name: "A", size: "lg" })).toContain("h-16 w-16");
  });
});
