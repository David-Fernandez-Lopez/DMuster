import { createElement } from "react";

import { render } from "./kitTestSupport";
import Skeleton, { SkeletonGroup } from "./Skeleton";

// RW-13 · Skeleton: content-shaped, decorative, motion-safe, announced once by its group.

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe("Skeleton", () => {
  it("pulses only when motion is allowed and is decorative", () => {
    const html = render(Skeleton, {});
    expect(html).toContain("motion-safe:animate-pulse");
    expect(html).not.toMatch(/(?<!motion-safe:)animate-pulse/);
    expect(html).toContain('aria-hidden="true"');
  });

  it("has the shapes of a line, a card and an avatar", () => {
    expect(render(Skeleton, { shape: "block" })).toContain("h-[120px]");
    expect(render(Skeleton, { shape: "circle" })).toContain("rounded-full");
    expect(render(Skeleton, { shape: "line" })).toContain("h-4");
  });

  it("announces «loading» once, from a status region outside the hidden blocks", () => {
    const html = render(SkeletonGroup, {}, createElement(Skeleton, { shape: "block" }), createElement(Skeleton, { shape: "block" }));
    expect(html).toContain('role="status"');
    expect(html.match(/common\.loading/g)).toHaveLength(1);
    expect(html.indexOf("common.loading")).toBeLessThan(html.indexOf('aria-hidden="true"'));
  });
});
