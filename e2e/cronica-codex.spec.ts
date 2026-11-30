import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

import { storageStatePath } from "./env";

// CR-04: the codex page on its development test page (/cronica/prueba).
// Reduced motion keeps the entrance animations from transforming elements
// while they are measured.
test.use({
  storageState: storageStatePath("paola"),
  viewport: { width: 405, height: 720 },
  reducedMotion: "reduce",
});

test("the illuminated number turns only its texture, never the figure", async ({ page }) => {
  await page.goto("/cronica/prueba?v=capitulares");
  const sizes = ["1", "2", "3"];
  for (const digits of sizes) {
    const illum = page.getByTestId(`codex-${digits}`).getByRole("img");
    await expect(illum).toBeVisible();
    const transforms = await illum.evaluate((el) => ({
      box: getComputedStyle(el).transform,
      texture: getComputedStyle(el, "::before").transform,
      rot: Number(el.getAttribute("data-texture-rot")),
    }));
    expect(transforms.box).toBe("none");
    if (transforms.rot % 360 !== 0) expect(transforms.texture).not.toBe("none");
  }
});

test("the stains of a screen are the same on every load", async ({ page }) => {
  const read = () =>
    page
      .getByTestId("codex-2")
      .locator("img")
      .evaluateAll((imgs) => imgs.map((img) => `${img.getAttribute("src")} ${img.getAttribute("style")}`));

  await page.goto("/cronica/prueba?v=capitulares");
  const first = await read();
  await page.reload();
  const second = await read();

  expect(first.length).toBeGreaterThanOrEqual(2);
  expect(second).toEqual(first);
});

test("the codex page has no serious or critical accessibility violations", async ({ page }) => {
  await page.goto("/cronica/prueba?v=capitulares");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
});
