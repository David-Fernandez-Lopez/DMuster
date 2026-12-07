import AutoTextarea from "./AutoTextarea";
import { render } from "./kitTestSupport";

// RW-13 · AutoTextarea: a textarea that sizes to its text, capped, with the form-field look.

describe("AutoTextarea", () => {
  it("is a textarea that grows by CSS where it can and is capped", () => {
    const html = render(AutoTextarea, { name: "description", defaultValue: "Hola", maxRows: 6 });
    expect(html.startsWith("<textarea")).toBe(true);
    expect(html).toContain("field-sizing:content");
    expect(html).toContain("max-height:calc(6 * 1.5em + 1rem)");
    expect(html).toContain('name="description"');
    expect(html).toContain("Hola");
  });
});
