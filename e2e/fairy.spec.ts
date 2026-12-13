import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { E2E_PASSWORD } from "./env";
import { signIn } from "./signIn";

// FA-01 · the companion fairy: off for the seeded accounts, switched on from Perfil, decorative (aria-hidden, no new axe
// violation), perched on a landmark, gone for a while when pressed, still on the logo under reduced motion, and gone again
// when switched off. Signs in as David, whom no other spec uses, so turning her on never reaches another test.
test.setTimeout(240_000); // pages compile on first visit in the dev server

const FAIRY = "[data-fairy]";

/**
 * Flips the «Hada acompañante» switch to the wanted state on /profile and waits for the server action to settle.
 *
 * @param {Page} page
 * @param {boolean} on
 */
async function setFairy(page: Page, on: boolean): Promise<void> {
  await page.goto("/profile");
  const toggle = page.getByRole("switch", { name: "Hada acompañante" });
  await expect(toggle).toBeVisible({ timeout: 90_000 });
  if ((await toggle.isChecked()) !== on) {
    await toggle.click();
  }
  await expect(toggle).toBeChecked({ checked: on });
  // The action revalidates the layout: wait until the fairy follows the switch.
  await expect(page.locator(FAIRY)).toHaveCount(on ? 1 : 0, { timeout: 15_000 });
}

test.describe("the companion fairy", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("is switched on from Perfil, perches, can be shooed and switched off", async ({ page }) => {
    await signIn(page, "david@e2e.test", E2E_PASSWORD);
    await expect(page.locator(FAIRY)).toHaveCount(0);

    try {
      await setFairy(page, true);
      await page.goto("/");
      const fairy = page.locator(FAIRY);
      await expect(fairy).toHaveAttribute("aria-hidden", "true");

      // She arrives (first visit about 3 s after load) and, after a flight and maybe a wander or a chase, sits on a perch.
      await expect(fairy).toHaveAttribute("data-mode", "perched", { timeout: 60_000 });
      await expect(fairy).not.toHaveAttribute("data-perch", "");

      // Decorative: nothing new for axe while she is on screen.
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("nextjs-portal")
        .analyze();
      expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

      // A press sends her away.
      await page.locator(".dm-fairy-body").click();
      await expect(fairy).toHaveAttribute("data-mode", "away", { timeout: 10_000 });
    } finally {
      await setFairy(page, false);
    }
    await page.goto("/");
    await expect(page.locator(FAIRY)).toHaveCount(0);
  });

  test("keeps still on the logo under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signIn(page, "david@e2e.test", E2E_PASSWORD);

    try {
      await setFairy(page, true);
      await page.goto("/");
      const fairy = page.locator(FAIRY);
      await expect(fairy).toHaveAttribute("data-mode", "perched", { timeout: 30_000 });
      await expect(fairy).toHaveAttribute("data-perch", "logo");

      const first = await fairy.evaluate((node) => (node as HTMLElement).style.transform);
      await page.waitForTimeout(1500);
      expect(await fairy.evaluate((node) => (node as HTMLElement).style.transform)).toBe(first);

      // Over the wordmark: her seat is inside the bar.
      const seat = await fairy.boundingBox();
      const bar = await page.locator("header").first().boundingBox();
      expect(seat && bar && seat.y + seat.height / 2 <= bar.y + bar.height).toBe(true);
    } finally {
      await setFairy(page, false);
    }
  });
});
