import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { RUNE_NAMES } from "@/lib/runes";

import Rune from "./Rune";

// RW-09 · a rune is a shape, never writing and never announced: aria-hidden, no role, no label.

describe("Rune", () => {
  it("is hidden from assistive technology, whatever the rune or the tone", () => {
    for (const name of RUNE_NAMES) {
      for (const tone of ["incised", "plain"] as const) {
        const html = renderToStaticMarkup(createElement(Rune, { name, tone }));
        expect({ name, tone, hidden: html.includes('aria-hidden="true"') }).toEqual({ name, tone, hidden: true });
        expect(html).not.toContain("role=");
        expect(html).not.toContain("aria-label");
      }
    }
  });

  it("cuts the incised rune twice (the light and the cut) and the plain one once", () => {
    expect(renderToStaticMarkup(createElement(Rune, { name: "dagaz" })).match(/<path/g)).toHaveLength(2);
    expect(renderToStaticMarkup(createElement(Rune, { name: "dagaz", tone: "plain" })).match(/<path/g)).toHaveLength(1);
  });
});
