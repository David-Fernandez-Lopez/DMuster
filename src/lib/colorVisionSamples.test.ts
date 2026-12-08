import { readFileSync } from "node:fs";
import path from "node:path";

import { COLOR_VISIONS } from "@/lib/colorVision";
import { COLOR_VISION_SAMPLES } from "@/lib/colorVisionSamples";

const css = readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");

/** The first S/O/T/N/B declarations of the blocks written for a selector. */
function declared(selector: string): string[] {
  const body = css.split(`\n${selector} {`).slice(1).map((part) => part.split("}")[0]).join("\n");
  return ["s", "o", "t", "n", "b"].map((state) => new RegExp(`--color-${state}: (light-dark\\([^)]*\\));`).exec(body)![1]);
}

describe("colour-vision swatches", () => {
  it("match the stylesheet", () => {
    expect(COLOR_VISION_SAMPLES.off).toEqual(declared(":root"));
    for (const mode of COLOR_VISIONS) {
      expect(COLOR_VISION_SAMPLES[mode]).toEqual(declared(`:root[data-color-vision="${mode}"]`));
    }
  });
});
