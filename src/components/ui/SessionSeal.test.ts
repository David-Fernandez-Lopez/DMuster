import { render } from "./kitTestSupport";
import SessionSeal from "./SessionSeal";

// RW-13 · SessionSeal: icon + word + time on brand, and a compact form that keeps the word for screen readers.

describe("SessionSeal", () => {
  it("shows the seal icon, the word and the time on a brand fill with on-brand text", () => {
    const html = render(SessionSeal, { label: "Confirmada", time: "20:00" });
    expect(html).toContain("<svg");
    expect(html).toContain("Confirmada");
    expect(html).toContain("20:00");
    expect(html).toContain("bg-brand");
    expect(html).toContain("text-on-brand");
  });

  it("compact is the seal alone, with the word for assistive technology", () => {
    const html = render(SessionSeal, { label: "Confirmada", compact: true });
    expect(html).toContain("<svg");
    expect(html).toContain("sr-only");
    expect(html).not.toContain("bg-brand ");
  });
});
