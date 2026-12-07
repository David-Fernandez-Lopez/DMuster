import { createElement } from "react";

import InfoTip from "./InfoTip";
import { render } from "./kitTestSupport";

// RW-13 · InfoTip: an ⓘ button that controls a popover with the text, with a 44 px hit area.

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe("InfoTip", () => {
  const html = render(InfoTip, { label: "Tiradas" }, createElement("span", null, "Explicación"));

  it("names its button and points it at the popover", () => {
    const controls = /aria-controls="([^"]+)"/.exec(html)![1];
    expect(html).toContain(`id="${controls}"`);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("infoTip.label: Tiradas");
  });

  it("holds the text in a popover in the top layer", () => {
    expect(html).toContain('popover="auto"');
    expect(html).toContain("Explicación");
  });

  it("has a hit area of 44 px", () => {
    expect(html).toContain("h-11 w-11");
  });
});
