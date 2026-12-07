import { render } from "./kitTestSupport";
import Switch from "./Switch";

// RW-13 · Switch: a native checkbox with role=switch, visible text, a tick in the thumb, posts by name.

describe("Switch", () => {
  it("is a native checkbox with the switch role, so it submits in a form", () => {
    const html = render(Switch, { label: "Mostrar", name: "showDmRolls", defaultChecked: true });
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('role="switch"');
    expect(html).toContain('name="showDmRolls"');
    expect(html).toContain("checked");
  });

  it("keeps the label and the hint visible", () => {
    const html = render(Switch, { label: "Mostrar", hint: "Desactivado por defecto" });
    expect(html).toContain(">Mostrar<");
    expect(html).toContain("Desactivado por defecto");
  });

  it("draws a tick in the thumb so the state is not colour alone", () => {
    expect(render(Switch, { label: "x" })).toContain("<svg");
  });

  it("can be disabled", () => {
    expect(render(Switch, { label: "x", disabled: true })).toContain("disabled");
  });
});
