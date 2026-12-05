import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import Menu, { groupMenuItems, type MenuItem } from "./Menu";

// RW-11 · the ⋯ menu: an icon trigger that names itself, and destructive entries always last, apart, in red.

const noop = () => {};
const ITEMS: MenuItem[] = [
  { label: "Quitar", destructive: true, onSelect: noop },
  { label: "Editar", onSelect: noop },
  { label: "Copiar", onSelect: noop },
  { label: "Eliminar", destructive: true, onSelect: noop },
];

describe("groupMenuItems", () => {
  it("keeps the ordinary entries in the given order and moves the destructive ones apart", () => {
    const { regular, destructive } = groupMenuItems(ITEMS);
    expect(regular.map((i) => i.label)).toEqual(["Editar", "Copiar"]);
    expect(destructive.map((i) => i.label)).toEqual(["Quitar", "Eliminar"]);
  });
});

describe("Menu", () => {
  const html = renderToStaticMarkup(createElement(Menu, { label: "Acciones de Vampiro", items: ITEMS }));

  it("has a 44 px icon trigger that names itself and announces a menu", () => {
    expect(html).toContain('aria-label="Acciones de Vampiro"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("dm-btn-icon");
  });

  it("renders the destructive entries last, after a separator, in red", () => {
    const order = [...html.matchAll(/role="menuitem"[^>]*>(?:<svg.*?<\/svg>)?([^<]+)</g)].map((m) => m[1]);
    expect(order).toEqual(["Editar", "Copiar", "Quitar", "Eliminar"]);
    expect(html.indexOf('role="separator"')).toBeGreaterThan(html.indexOf("Copiar"));
    expect(html.indexOf('role="separator"')).toBeLessThan(html.indexOf("Quitar"));
    expect(html.match(/text-n/g)).toHaveLength(2);
  });

  it("draws no separator when there is only one kind of entry", () => {
    const only = renderToStaticMarkup(
      createElement(Menu, { label: "x", items: [{ label: "Quitar", destructive: true, onSelect: noop }] }),
    );
    expect(only).not.toContain('role="separator"');
  });

  it("is a popover in the top layer so no card can clip it", () => {
    expect(html).toContain('popover="auto"');
    expect(html).toContain('role="menu"');
  });
});
