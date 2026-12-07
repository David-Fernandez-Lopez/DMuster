
import { render } from "@/components/ui/kitTestSupport";
import BrandMark from "./BrandMark";
import MenuToggleIcon from "./MenuToggleIcon";
import NavMenu from "./NavMenu";
import NavLinks from "./NavLinks";
import PendingBadge from "./PendingBadge";

// RW-14 · the pieces of the wooden bar.

let pathname = "/availability";
jest.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push: () => {} }),
}));

const items = [
  { href: "/", label: "Calendario" },
  { href: "/availability", label: "Mi disponibilidad", badge: 12, badgeLabel: "12 días por responder" },
  { href: "/campaigns", label: "Campañas" },
];

describe("PendingBadge", () => {
  it("shows the number to the eyes and the words to screen readers", () => {
    const html = render(PendingBadge, { count: 12, label: "12 días por responder" });
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(">12<");
    expect(html).toContain("sr-only");
    expect(html).toContain("12 días por responder");
    expect(html).toContain("bg-t-fill");
  });

  it("caps at 99+ and draws nothing at zero", () => {
    expect(render(PendingBadge, { count: 250, label: "x" })).toContain(">99+<");
    expect(render(PendingBadge, { count: 0, label: "x" })).toBe("");
  });
});

describe("NavLinks", () => {
  it("marks the current link and leaves the pill to the wood rule", () => {
    const html = render(NavLinks, { items });
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*>Mi disponibilidad/);
    expect(html).not.toContain("bg-brand");
    expect(html).toContain("text-wood-muted");
  });

  it("puts the counter on the link and never breaks a link into two lines", () => {
    const html = render(NavLinks, { items });
    expect(html).toContain("12 días por responder");
    expect(html).toContain("whitespace-nowrap");
  });

  it("matches nested paths and the calendar only at the root", () => {
    pathname = "/campaigns/abc/players";
    expect(render(NavLinks, { items })).toMatch(/aria-current="page"[^>]*>Campañas/);
    pathname = "/availability";
  });
});

describe("NavLinks stacked in the ☰", () => {
  it("separates every option with a black line, outside the round pill", () => {
    const html = render(NavLinks, { items, orientation: "vertical" });
    expect(html).toContain("divide-y divide-black/60");
    expect(html.match(/<div class="py-0\.5">/g)).toHaveLength(items.length);
  });
});

describe("MenuToggleIcon", () => {
  it("draws the six runes with dagaz lit first, decorative", () => {
    const html = render(MenuToggleIcon, { open: false });
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/class="rune-step/g)).toHaveLength(6);
    expect(html).toMatch(/is-first/);
    expect(html).not.toContain("is-cycling");
  });

  it("starts the cycle and the turn with the same open state", () => {
    const html = render(MenuToggleIcon, { open: true });
    expect(html.match(/is-cycling/g)).toHaveLength(6);
    expect(html).toContain("spin-hex_6s");
  });
});

describe("BrandMark", () => {
  it("is the same hexagon with the six runes, decorative and in the wood's logo colour", () => {
    const html = render(BrandMark, {});
    expect(html).toContain("dm-wood-logo");
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/class="rune-step/g)).toHaveLength(6);
    expect(html).not.toContain("is-cycling-once");
  });
});

describe("NavMenu", () => {
  const props = {
    primaryItems: items,
    menuItems: [{ href: "/statistics", label: "Estadísticas" }],
    logout: () => {},
    labels: { open: "Abrir menú", close: "Cerrar menú", logout: "Cerrar sesión", pending: "12 días por responder" },
  };

  it("is there at every width, closed", () => {
    const html = render(NavMenu, { ...props, pending: 12 });
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toMatch(/<div[^>]*class="relative ml-auto xl:hidden/);
  });

  it("names the button with the counter only below xl, where the counter is drawn", () => {
    const html = render(NavMenu, { ...props, pending: 12 });
    expect(html).toMatch(/class="sr-only">Abrir menú<span class="xl:hidden">, (<!-- -->)?12 días por responder/);
    expect(html).toContain("-top-1 xl:hidden");
  });

  it("keeps the plain name when nothing is pending", () => {
    expect(render(NavMenu, { ...props, pending: 0 })).not.toContain("por responder");
  });
});
