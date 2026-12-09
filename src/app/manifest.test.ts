import { readFileSync } from "node:fs";
import path from "node:path";

import manifest, { WOOD_COLOR } from "./manifest";

/**
 * Reads the pixel size of a PNG from its IHDR header.
 *
 * @param {string} file - Path relative to `public/`.
 * @returns {string} "WxH".
 */
function pngSize(file: string): string {
  const bytes = readFileSync(path.join(process.cwd(), "public", file));
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

describe("web app manifest", () => {
  const m = manifest();

  it("opens full screen on the calendar", () => {
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/");
  });

  it("uses the wood colour of the stylesheet", () => {
    const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(css).toMatch(new RegExp(`--color-wood:[^;]*${WOOD_COLOR}`, "i"));
    expect(m.theme_color).toBe(WOOD_COLOR);
    expect(m.background_color).toBe(WOOD_COLOR);
  });

  it("declares icons that exist at the size they claim, with 192, 512 and a maskable one", () => {
    for (const icon of m.icons ?? []) {
      expect(pngSize(icon.src)).toBe(icon.sizes);
    }
    const sizes = (m.icons ?? []).map((i) => `${i.sizes}:${i.purpose}`);
    expect(sizes).toEqual(expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]));
  });
});
