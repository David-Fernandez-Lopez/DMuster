import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// RW-09 · the generated textures (wood veins and grain) stay tiny: under 10 KB in total.

const DIR = join(__dirname, "../../public/textures");

it("keeps every texture under 10 KB in total", () => {
  const files = readdirSync(DIR);
  expect(files).toEqual(expect.arrayContaining(["veta-luz.svg", "veta-oscura.svg", "grano.svg", "grano-claro.svg"]));
  const total = files.reduce((sum, file) => sum + statSync(join(DIR, file)).size, 0);
  expect(total).toBeLessThan(10 * 1024);
});
