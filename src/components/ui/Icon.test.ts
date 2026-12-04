import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import Icon, { ICON_NAMES, ICON_STROKE, type IconName } from "./Icon";

// RW-08 · the one icon component: every name draws, at the design set's stroke, and is
// decorative unless it is given a label.

const render = (name: IconName, label?: string) => renderToStaticMarkup(createElement(Icon, { name, label }));

describe("Icon", () => {
  it("has the generic and the own icons", () => {
    for (const name of ["menu", "chevron-down", "x", "check", "plus", "minus", "arrow-left", "status-s", "status-o", "status-t", "status-n", "status-b", "status-none", "crit", "fumble", "seal", "retired", "fallen"]) {
      expect(ICON_NAMES).toContain(name);
    }
  });

  it("draws one svg per name", () => {
    for (const name of ICON_NAMES) {
      const html = render(name);
      expect({ name, svgs: (html.match(/<svg/g) ?? []).length }).toEqual({ name, svgs: 1 });
    }
  });

  it("uses the 1.75 stroke on every icon (lucide's and our own)", () => {
    expect(ICON_STROKE).toBe(1.75);
    for (const name of ICON_NAMES) expect({ name, html: render(name) }).toEqual({ name, html: expect.stringContaining('stroke-width="1.75"') });
  });

  it("is hidden from assistive technology unless it has a label", () => {
    expect(render("check")).toContain('aria-hidden="true"');
    expect(render("check")).not.toContain("role=");
    const named = render("status-s", "Sí");
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-label="Sí"');
    expect(named).not.toContain("aria-hidden");
  });

  it("gives each answer its own silhouette, so states never rely on colour", () => {
    const states = ["status-s", "status-o", "status-t", "status-n", "status-b", "status-none"] as const;
    expect(new Set(states.map((name) => render(name))).size).toBe(states.length);
    expect(render("crit")).not.toBe(render("fumble"));
  });
});
