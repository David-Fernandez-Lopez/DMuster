import { readFileSync } from "node:fs";
import path from "node:path";

import { contrastRatio } from "@/lib/colorScience";

// CR-10: the contrast table of the handoff's «Accesibilidad», checked against the
// tokens the page really uses (the `.w3` block of the CSS Module).
const css = readFileSync(path.join(__dirname, "../../components/cronica/cronica.module.css"), "utf8");

/**
 * A colour token of the `.w3` block.
 *
 * @param {string} name - Token name without the dashes ("ink-muted").
 * @returns {string} Its hex value.
 */
function token(name: string): string {
  const block = css.slice(css.indexOf(".w3 {"), css.indexOf("}", css.indexOf(".w3 {")));
  const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block);
  if (!match) throw new Error(`token --${name} not found in .w3`);
  return match[1];
}

// The parchment's base colour (`.parch`), before its grain and stains.
const PARCHMENT = "#efe2c9";
// The darkest pixel of `pergamino.jpg` inside the page's margins (measured with a
// canvas, ignoring the outer 40 px where no text goes): "the paper's darkest part".
const DARKEST_PAPER = "#e5d4b8";
// The handoff quotes its ratios to one decimal, so a figure of "6,7" means >= 6.65.
const ROUNDING = 0.05;

describe("the chronicle's contrast table", () => {
  it("ink on parchment is at least 5.7:1", () => {
    expect(contrastRatio(token("ink"), PARCHMENT)).toBeGreaterThanOrEqual(5.7);
  });

  it("muted ink stays at 5:1 even on the paper's darkest part", () => {
    expect(contrastRatio(token("ink-muted"), PARCHMENT)).toBeGreaterThanOrEqual(5);
    expect(contrastRatio(token("ink-muted"), DARKEST_PAPER)).toBeGreaterThanOrEqual(5);
  });

  it("light text on the brand colour is at least 6.7:1", () => {
    expect(contrastRatio(token("on-brand"), token("brand"))).toBeGreaterThanOrEqual(6.7 - ROUNDING);
  });

  it("the leaf on the forest is at least 7.6:1 and the secondary text 6.5:1", () => {
    expect(contrastRatio(token("leaf"), token("sky"))).toBeGreaterThanOrEqual(7.6 - ROUNDING);
    expect(contrastRatio(token("mist-2"), token("sky"))).toBeGreaterThanOrEqual(6.5 - ROUNDING);
    expect(contrastRatio(token("mist"), token("sky"))).toBeGreaterThanOrEqual(7);
  });

  it("the map's mid brown (a non-text mark) is 3.6:1 on the parchment", () => {
    expect(contrastRatio(token("brand-mid"), PARCHMENT)).toBeGreaterThanOrEqual(3.6 - ROUNDING);
  });

  it("brand text on the parchment passes AA", () => {
    expect(contrastRatio(token("brand"), PARCHMENT)).toBeGreaterThanOrEqual(4.5);
  });
});
