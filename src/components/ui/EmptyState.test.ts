import { createElement } from "react";

import EmptyState from "./EmptyState";
import Illustration, { type IllustrationName } from "./illustrations";
import { render } from "./kitTestSupport";

// RW-13 · EmptyState and its four illustrations.

const NAMES: IllustrationName[] = ["rune", "dice", "map", "scroll"];

describe("Illustration", () => {
  it.each(NAMES)("%s is decorative, drawn in currentColor on the icons' stroke", (name) => {
    const html = render(Illustration, { name });
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('stroke-width="1.75"');
    expect(html).toContain('viewBox="0 0 64 64"');
    expect(html).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
  });

  it("draws four different pictures", () => {
    expect(new Set(NAMES.map((name) => render(Illustration, { name }))).size).toBe(4);
  });
});

describe("EmptyState", () => {
  it("is a dashed card with the illustration, the phrase, the help and the action", () => {
    const html = render(EmptyState, {
      illustration: "dice",
      title: "Ningún dado ha rodado",
      text: "Cuando salga un crítico, quedará escrito.",
      action: { label: "Ver el registro", href: "/rolls" },
    });
    expect(html).toContain("border-dashed");
    expect(html).toContain("<svg");
    expect(html).toContain("Ningún dado ha rodado");
    expect(html).toContain("Cuando salga un crítico");
    expect(html).toContain('href="/rolls"');
  });

  it("takes its own controls instead of a link", () => {
    const html = render(EmptyState, { illustration: "map", title: "Vacío" }, createElement("button", null, "Anotar"));
    expect(html).toContain(">Anotar<");
  });

  it("works with a title alone", () => {
    expect(render(EmptyState, { illustration: "scroll", title: "Solo título" })).not.toContain("<a ");
  });
});
