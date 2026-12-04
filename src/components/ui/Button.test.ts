import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import Button from "./Button";
import { buttonClass } from "./buttonClass";
import StatusChoice from "./StatusChoice";

// RW-10 · the button components: each variant carries its recipe class, an icon-only button is always
// named, and an answer button says whether it is pressed.

const html = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node);

describe("Button", () => {
  it("is a type=button with the vitela recipe and its variant", () => {
    const cases = {
      primary: "dm-btn-primary",
      secondary: "dm-btn-secondary",
      danger: "dm-btn-danger",
      dangerSolid: "dm-btn-danger-solid",
    } as const;
    for (const [variant, cls] of Object.entries(cases)) {
      const out = html(createElement(Button, { variant: variant as keyof typeof cases }, "Go"));
      expect(out).toContain('type="button"');
      expect(out).toContain("dm-btn");
      expect(out).toContain(cls);
    }
  });

  it("is secondary by default and keeps the caller's layout utilities", () => {
    const out = html(createElement(Button, { className: "flex-1" }, "Go"));
    expect(out).toContain("dm-btn-secondary");
    expect(out).toContain("flex-1");
  });

  it("lets a submit button stay a submit", () => {
    expect(html(createElement(Button, { type: "submit" }, "Send"))).toContain('type="submit"');
  });

  it("names an icon-only button and hides its icon", () => {
    const out = html(createElement(Button, { variant: "icon", icon: "x", label: "Cerrar" }));
    expect(out).toContain('aria-label="Cerrar"');
    expect(out).toContain("dm-btn-icon");
    expect(out).toContain('aria-hidden="true"');
  });
});

describe("buttonClass", () => {
  it("never mentions a white text colour or the old btn classes", () => {
    for (const variant of ["primary", "secondary", "danger", "dangerSolid", "icon"] as const) {
      const cls = buttonClass(variant, "w-full");
      expect(cls).toContain("dm-btn");
      expect(cls).toContain("w-full");
      expect(cls).not.toMatch(/(?<![\w-])btn(?![\w-])|text-white/);
    }
  });
});

describe("StatusChoice", () => {
  const render = (pressed: boolean, extra = {}) =>
    html(createElement(StatusChoice, { status: "O", pressed, label: "Sí (Online)", shortLabel: "Online", onPress: () => {}, ...extra }));

  it("shows the short word, names itself in full and says whether it is pressed", () => {
    const on = render(true);
    expect(on).toContain('aria-pressed="true"');
    expect(on).toContain('aria-label="Sí (Online)"');
    expect(on).toContain(">Online<");
    expect(on).toContain("dm-status-o");
    expect(render(false)).toContain('aria-pressed="false"');
  });

  it("stacks the word under the icon on a narrow container and puts it beside the icon on a wide one", () => {
    expect(render(false)).toContain("flex-col @sm:flex-row");
    expect(render(false, { layout: "row" })).toContain("flex-row");
    expect(render(false, { layout: "stack" })).not.toContain("flex-row");
  });

  it("adds a tick when pressed only if asked to", () => {
    expect(render(true, { mark: true })).toContain("lucide-check");
    expect(render(true)).not.toContain("lucide-check");
    expect(render(false, { mark: true })).not.toContain("lucide-check");
  });
});
