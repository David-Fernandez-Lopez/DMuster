import { fakeT, render } from "./kitTestSupport";
import Stepper from "./Stepper";

// RW-13 · Stepper: − / + around «4 de 7», disabled at the ends, announced politely.

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key) }) }));

describe("Stepper", () => {
  const base = { label: "Mínimo", max: 7, onChange: () => {} };

  it("shows the value with its total in a polite output between two named buttons", () => {
    const html = render(Stepper, { ...base, value: 4, total: 7 });
    expect(html).toContain("<output");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain(fakeT("stepper.of", { value: 4, total: 7 }).replace(/"/g, "&quot;"));
    expect(html).toContain('aria-label="stepper.decrease');
    expect(html).toContain('aria-label="stepper.increase');
    expect(html).toContain('role="group"');
  });

  it("disables the minus at the minimum and the plus at the maximum", () => {
    const low = render(Stepper, { ...base, value: 0, min: 0, total: 7 });
    expect(low.match(/disabled=""/g)).toHaveLength(1);
    expect(low.indexOf('disabled=""')).toBeLessThan(low.indexOf("<output"));
    const high = render(Stepper, { ...base, value: 7, total: 7 });
    expect(high.indexOf('disabled=""')).toBeGreaterThan(high.indexOf("<output"));
  });

  it("lets the caller word the value", () => {
    expect(render(Stepper, { ...base, value: 0, format: () => "Sin mínimo" })).toContain("Sin mínimo");
  });
});
