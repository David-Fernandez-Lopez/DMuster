import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import Panel from "./Panel";

// RW-12 · the panel: a named dialog under the bar, wood header, a close button, a bottom sheet on a phone.

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => (key === "common.close" ? "Cerrar" : key) }) }));

const html = renderToStaticMarkup(
  createElement(
    Panel,
    { title: "Viernes, 4 de diciembre", subtitle: "2 campañas viables", onClose: () => {} } as ComponentProps<typeof Panel>,
    createElement("p", null, "Body"),
  ),
);

describe("Panel", () => {
  it("is a dialog named by its title, and not modal (the bar stays usable)", () => {
    const labelled = /role="dialog"[^>]*aria-labelledby="([^"]+)"|aria-labelledby="([^"]+)"[^>]*role="dialog"/.exec(html);
    const id = labelled?.[1] ?? labelled?.[2];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain('aria-modal="false"');
    expect(html).toContain("Viernes, 4 de diciembre");
  });

  it("has a wood header with the subtitle and a named close button", () => {
    expect(html).toContain("dm-wood");
    expect(html).toContain("2 campañas viables");
    expect(html).toContain('aria-label="Cerrar"');
  });

  it("stays under the navigation bar and is a sheet on a phone, centred from md", () => {
    expect(html).toContain("z-[5]");
    expect(html).toContain("items-end");
    expect(html).toContain("rounded-t-[var(--radius-card)]");
    expect(html).toContain("md:items-start");
    expect(html).toContain("md:w-[min(92vw,420px)]");
    expect(html).toContain("md:max-h-[calc(100dvh-6.5rem)]"); // tall content scrolls inside, never off the screen
    expect(html).toContain("dm-panel-box");
  });

  it("scrolls its body and draws a decorative grab bar", () => {
    expect(html).toContain("overflow-y-auto");
    expect(html).toMatch(/aria-hidden="true"[^>]*md:hidden|md:hidden[^>]*aria-hidden="true"/);
    expect(html).toContain("Body");
  });
});
