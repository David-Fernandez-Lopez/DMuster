import { render } from "./kitTestSupport";
import SegmentedControl from "./SegmentedControl";

// RW-13 · SegmentedControl: buttons, links or form submits; the active one filled and ticked, names exact.

const options = [
  { value: "pending", label: "Pendientes" },
  { value: "all", label: "Todas" },
];

describe("SegmentedControl", () => {
  it("renders toggle buttons with aria-pressed and a tick on the active one", () => {
    const html = render(SegmentedControl, { label: "Ver", options, value: "all", onChange: () => {} });
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html.match(/<svg/g)).toHaveLength(1);
    expect(html).toContain("bg-brand");
  });

  it("keeps the tick out of the accessible name and reserves its room on every segment", () => {
    const html = render(SegmentedControl, { label: "Ver", options, value: "all", onChange: () => {} });
    expect(html.match(/aria-hidden="true"/g)!.length).toBeGreaterThanOrEqual(2);
    expect(html.match(/h-3\.5 w-3\.5/g)!.length).toBeGreaterThanOrEqual(2);
  });

  it("renders links with aria-current when every option has an href", () => {
    const html = render(SegmentedControl, {
      label: "Vista",
      value: "lista",
      options: [
        { value: "tabla", label: "Tabla", href: "/a" },
        { value: "lista", label: "Lista", href: "/b" },
      ],
    });
    expect(html.startsWith("<nav")).toBe(true);
    expect(html).toContain('href="/b"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("renders submit buttons that post their value under the field name", () => {
    const html = render(SegmentedControl, { label: "Idioma", options, value: "pending", name: "locale" });
    expect(html).toContain('type="submit"');
    expect(html).toContain('name="locale"');
    expect(html).toContain('value="all"');
  });

  it("can be disabled while a save runs", () => {
    expect(render(SegmentedControl, { label: "x", options, value: "all", name: "n", disabled: true })).toContain("disabled");
  });
});
