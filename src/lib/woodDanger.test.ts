import { readFileSync } from "node:fs";
import { join } from "node:path";

import { contrastRatio } from "./colorScience";

// RW-14 · the red «Cerrar sesión» on the wooden menu reads at 4.5:1 on the walnut in both themes and every palette.

const CSS = readFileSync(join(__dirname, "../app/globals.css"), "utf8");

/** The light and dark values of each `light-dark()` declaration of a custom property, one per palette block. */
function pairs(name: string): { light: string; dark: string }[] {
  return [...CSS.matchAll(new RegExp(`${name}: light-dark\\((#[0-9a-f]{6}), (#[0-9a-f]{6})\\)`, "gi"))].map((m) => ({
    light: m[1],
    dark: m[2],
  }));
}

describe("red on wood", () => {
  const [wood] = pairs("--color-wood");
  const pale = /\.dm-wood-danger\s*\{\s*color: light-dark\((#[0-9a-f]{6}), var\(--color-n\)\);/i.exec(CSS)?.[1];

  it("uses a pale red in Pergamino and the theme's No red in Bosque", () => {
    expect(pale).toBeTruthy();
    expect(contrastRatio(pale!, wood.light)).toBeGreaterThanOrEqual(4.5);
  });

  it("reads on the dark walnut with the No red of every palette", () => {
    const reds = pairs("--color-n");
    expect(reds.length).toBeGreaterThanOrEqual(5);
    for (const red of reds) expect(contrastRatio(red.dark, wood.dark)).toBeGreaterThanOrEqual(4.5);
  });
});
