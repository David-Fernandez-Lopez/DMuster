import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-09 · the wood, runes and logo on the development-only showcase (`/dev/wood`), in both themes.
test.use({ storageState: storageStatePath("paola") });
test.setTimeout(240_000); // pages compile on first visit in the dev server

for (const colorScheme of ["dark", "light"] as const) {
  test.describe(`wood showcase (${colorScheme})`, () => {
    test.use({ colorScheme });

    test("every rune is hidden from assistive technology and the textures stay small", async ({ page }) => {
      const textures: { url: string; bytes: number }[] = [];
      page.on("response", async (response) => {
        if (response.url().includes("/textures/")) textures.push({ url: response.url(), bytes: (await response.body()).length });
      });

      await page.goto("/dev/wood");
      await expect(page.getByRole("heading", { name: "Madera, runas y logo" })).toBeVisible();
      await page.waitForLoadState("networkidle");

      const runes = await page.locator("svg.dm-rune").evaluateAll((nodes) =>
        nodes.map((n) => ({ hidden: n.getAttribute("aria-hidden"), role: n.getAttribute("role"), label: n.getAttribute("aria-label") })),
      );
      expect(runes.length).toBeGreaterThanOrEqual(18);
      expect(runes.every((r) => r.hidden === "true" && r.role === null && r.label === null)).toBe(true);

      expect(textures.length).toBeGreaterThan(0);
      for (const texture of textures) expect(texture.bytes, texture.url).toBeLessThan(10 * 1024);
    });

    test("has no serious accessibility violation, and the wood is on no button or card", async ({ page }) => {
      await page.goto("/dev/wood");
      await expect(page.getByRole("heading", { name: "Madera, runas y logo" })).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("nextjs-portal")
        .analyze();
      const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);

      // The wood is the frame: the example button and card beside it have no wood background.
      for (const name of ["A button (not wood)"]) {
        const image = await page.getByRole("button", { name }).evaluate((el) => getComputedStyle(el).backgroundImage);
        expect(image).not.toContain("veta");
      }
      const card = await page.getByText("A card (not wood)").evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(card).not.toContain("veta");
    });
  });
}
