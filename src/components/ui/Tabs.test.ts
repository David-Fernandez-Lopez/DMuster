import Tabs from "./Tabs";
import { render } from "./kitTestSupport";

// RW-13 · Tabs: route links, the current one underlined and aria-current, params carried over.

let pathname = "/statistics/me";
const search = "period=2026";
jest.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
}));

const items = [
  { href: "/statistics/group", label: "Grupo" },
  { href: "/statistics/campaigns", label: "Mis campañas" },
  { href: "/statistics/me", label: "Yo", badge: 3 },
];

describe("Tabs", () => {
  it("is a named nav of links with the current one marked", () => {
    const html = render(Tabs, { label: "Estadísticas", items });
    expect(html).toContain('aria-label="Estadísticas"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*>Yo/);
    expect(html).toContain("border-brand");
    expect(html).toContain(">3<");
  });

  it("carries the chosen query parameters from tab to tab", () => {
    const html = render(Tabs, { label: "x", items, preserveParams: ["period"] });
    expect(html).toContain('href="/statistics/group?period=2026"');
  });

  it("matches nested paths unless the tab is exact", () => {
    pathname = "/statistics/me/detail";
    expect(render(Tabs, { label: "x", items })).toMatch(/aria-current="page"[^>]*>Yo/);
    expect(render(Tabs, { label: "x", items: [{ href: "/statistics/me", label: "Yo", exact: true }] })).not.toContain("aria-current");
    pathname = "/statistics/me";
  });

  it("scrolls sideways and never up and down (no negative margin overflowing the box)", () => {
    const html = render(Tabs, { label: "x", items });
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("overflow-y-hidden");
    expect(html).not.toContain("-mb-px");
  });
});
