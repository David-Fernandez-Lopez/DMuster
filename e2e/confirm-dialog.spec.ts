import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-11 · the ⋯ menu and the confirmation dialog: the focus is trapped in the dialog and comes back to
// its trigger, Escape cancels, a real action runs only when confirmed, and both pass axe in both themes.
test.setTimeout(240_000); // pages compile on first visit in the dev server
test.use({ viewport: { width: 390, height: 844 } });

/**
 * Fails on serious or critical axe violations inside a selector.
 *
 * @param {Page} page - Page to check.
 * @param {string} include - Selector to limit the check to.
 * @returns {Promise<void>}
 */
async function expectNoBlockingViolations(page: Page, include: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .include(include)
    .analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
}

/**
 * Whether the focused element is inside the open dialog.
 *
 * @param {Page} page - The page.
 * @returns {Promise<boolean>} True when focus is within `<dialog open>`.
 */
function focusInsideDialog(page: Page): Promise<boolean> {
  return page.evaluate(() => !!document.activeElement?.closest("dialog[open]"));
}

test.describe("as Paola (DM)", () => {
  test.use({ storageState: storageStatePath("paola") });

  test("the ⋯ menu: destructive last, arrows move, Escape closes and gives focus back", async ({ page }) => {
    await page.goto("/campaigns");
    const trigger = page.getByRole("button", { name: "Más acciones de Academia" });
    await trigger.click();

    const menu = page.getByRole("menu", { name: "Más acciones de Academia" });
    await expect(menu).toBeVisible();
    // It opens right under its trigger, aligned to its right edge (not pinned to a corner of the page).
    const triggerBox = (await trigger.boundingBox())!;
    const menuBox = (await menu.boundingBox())!;
    expect(Math.abs(menuBox.x + menuBox.width - (triggerBox.x + triggerBox.width))).toBeLessThan(3);
    expect(menuBox.y).toBeGreaterThanOrEqual(triggerBox.y + triggerBox.height);
    expect(menuBox.y).toBeLessThan(triggerBox.y + triggerBox.height + 12);
    const items = menu.getByRole("menuitem");
    await expect(items.last()).toHaveText("Eliminar campaña");
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("End");
    await expect(items.last()).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("pressing the trigger again folds the menu", async ({ page }) => {
    await page.goto("/campaigns");
    const trigger = page.getByRole("button", { name: "Más acciones de Academia" });
    const menu = page.getByRole("menu", { name: "Más acciones de Academia" });
    await trigger.click();
    await expect(menu).toBeVisible();
    await trigger.click();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click(); // and it opens again
    await expect(menu).toBeVisible();
  });

  for (const colorScheme of ["dark", "light"] as const) {
    test(`${colorScheme}: the open menu and the open dialog pass axe`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/campaigns");
      await page.getByRole("button", { name: "Más acciones de Academia" }).click();
      await expectNoBlockingViolations(page, '[role="menu"]');
      await page.getByRole("menuitem", { name: "Eliminar campaña" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expectNoBlockingViolations(page, "dialog[open]");
    });
  }

  test("a dialog opened from the menu: Cancel has focus, Tab stays inside, Escape and Cancel give focus back", async ({ page }) => {
    await page.goto("/campaigns");
    const trigger = page.getByRole("button", { name: "Más acciones de Academia" });
    await trigger.click();
    await page.getByRole("menuitem", { name: "Eliminar campaña" }).click();

    const dialog = page.getByRole("dialog", { name: /¿Eliminar Academia/ });
    await expect(dialog).toBeVisible();
    // Centred in the viewport (Tailwind's reset removes the dialog's auto margin).
    const box = (await dialog.boundingBox())!;
    const view = page.viewportSize()!;
    expect(Math.abs(box.x + box.width / 2 - view.width / 2)).toBeLessThan(2);
    expect(Math.abs(box.y + box.height / 2 - view.height / 2)).toBeLessThan(2);
    await expect(dialog.getByRole("button", { name: "Cancelar" })).toBeFocused();
    for (let i = 0; i < 5; i += 1) {
      await page.keyboard.press("Tab");
      expect(await focusInsideDialog(page)).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await page.getByRole("menuitem", { name: "Eliminar campaña" }).click();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toBeVisible(); // the card is still there: nothing was deleted
  });

  test("holidays: the dialog counts the answers, and confirming removes only the holiday asked for", async ({ page }) => {
    await page.goto("/holidays");
    const trash = page.getByRole("button", { name: /^Quitar festivo:/ });
    const before = await trash.count();

    // Add a Monday about six weeks ahead nobody has answered, so the count line is the "nobody" one.
    const day = new Date();
    day.setUTCDate(day.getUTCDate() + 42);
    while (day.getUTCDay() !== 1) day.setUTCDate(day.getUTCDate() + 1);
    // Typing before the page hydrates leaves the field filled but the button off: type again until it takes.
    const add = page.getByRole("button", { name: "Añadir festivo" });
    await expect(async () => {
      await page.getByLabel("Fecha").fill("");
      await page.getByLabel("Fecha").fill(day.toISOString().slice(0, 10));
      await expect(add).toBeEnabled({ timeout: 1_000 });
    }).toPass({ timeout: 90_000 });
    await add.click();
    await expect(trash).toHaveCount(before + 1);

    await trash.last().click();
    const dialog = page.getByRole("dialog", { name: /¿Quitar el festivo del/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Nadie ha respondido ese día/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trash).toHaveCount(before + 1); // Escape cancels: still there

    await trash.last().click();
    await dialog.getByRole("button", { name: "Quitar festivo" }).click();
    // The DELETE route compiles on its first call in the dev server.
    await expect(dialog).toBeHidden({ timeout: 90_000 });
    await expect(trash).toHaveCount(before);
  });

  test("a session's ⋯ menu offers «Cancelar partida» and Escape leaves the session alone", async ({ page }) => {
    await page.goto("/sessions");
    const menus = page.getByRole("button", { name: "Acciones de la partida" });
    const count = await menus.count();
    test.skip(count === 0, "the seed has no session Paola directs");

    await menus.first().click();
    await page.getByRole("menuitem", { name: "Cancelar partida" }).click();
    const dialog = page.getByRole("dialog", { name: /¿Cancelar la partida del/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(/A quién le surgió algo/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(menus).toHaveCount(count);
  });
});

test.describe("as Ana (player)", () => {
  test.use({ storageState: storageStatePath("ana") });

  test("closing every session asks first, and Escape keeps the session", async ({ page }) => {
    await page.goto("/profile");
    const trigger = page.getByRole("button", { name: "Cerrar todas…", exact: true });
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "¿Cerrar todas las sesiones?" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("También esta")).toBeVisible();
    await page.keyboard.press("Tab");
    expect(await focusInsideDialog(page)).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await page.reload();
    await expect(page).toHaveURL(/\/profile/); // still signed in
  });

  test("leaving a campaign is a ⋯ menu entry with its own dialog", async ({ page }) => {
    await page.goto("/campaigns");
    const trigger = page.getByRole("button", { name: /^Más acciones de/ }).first();
    await trigger.click();
    await page.getByRole("menuitem", { name: "Salir de la campaña" }).click();
    const dialog = page.getByRole("dialog", { name: /¿Salir de/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Solo un máster podrá volver a añadirte.")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
  });
});
