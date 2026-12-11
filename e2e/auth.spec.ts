import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Browser, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-27 · The access screens: errors that say what is wrong and where, and an invitation that names the table.
test.setTimeout(180_000); // pages compile on first visit in the dev server
test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });

async function expectAccessible(page: Page, name: string): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), name).toBe(0);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map((v) => `${name} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

/** Creates an invitation as Paola and returns its path. */
async function invite(browser: Browser, email: string, withCampaign: boolean): Promise<{ path: string; id: string }> {
  const context = await browser.newContext({ storageState: storageStatePath("paola") });
  try {
    const page = await context.newPage();
    await page.goto("/campaigns");
    const href = await page.locator("main").getByRole("link", { name: "Academia", exact: true }).getAttribute("href", { timeout: 90_000 });
    const response = await page.request.post("/api/invitations", {
      data: withCampaign ? { email, campaignId: href!.split("/").pop(), role: "PLAYER" } : { email },
    });
    expect(response.ok()).toBe(true);
    const { url, invitation } = (await response.json()).data;
    return { path: new URL(url).pathname, id: invitation.id };
  } finally {
    await context.close();
  }
}

/** Cancels an invitation again, so a screenshot test leaves Academia's list as it found it (campaign-invitations counts its pending ones). */
async function revoke(browser: Browser, id: string): Promise<void> {
  const context = await browser.newContext({ storageState: storageStatePath("paola") });
  try {
    expect((await context.request.delete(`/api/invitations/${id}`)).ok()).toBe(true);
  } finally {
    await context.close();
  }
}

test("a wrong sign-in says so, marks the password and keeps the email", async ({ page }) => {
  await page.goto("/login");
  const email = page.locator('input[name="email"]');
  const password = page.locator('input[name="password"]');
  await expect(async () => {
    await email.fill("paola@e2e.test");
    await password.fill("not-the-password");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "no coinciden" })).toBeVisible({ timeout: 5000 });
  }).toPass();
  await expect(password).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveValue("paola@e2e.test");
  await expect(page.getByText("solo por invitación")).toBeVisible();
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: login, a dead link and an invitation fit and pass axe`, async ({ page, browser }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const { path, id } = await invite(browser, `shot-${colorScheme}@e2e.test`, true);
    for (const [name, url, heading] of [
      ["login", "/login", "DMuster"],
      ["dead", "/invite/not-a-token", "DMuster"],
      ["invite", path, "Academia"],
    ]) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({ timeout: 90_000 });
      await page.screenshot({ path: `artifacts/shots/rw27/${name}-${colorScheme}.png`, fullPage: true });
      await expectAccessible(page, name);
    }
    await page.setViewportSize({ width: 320, height: 700 });
    await expectAccessible(page, "invite-320");
    await revoke(browser, id);
  });
}

test("accepting names the table, flags the wrong field and signs in", async ({ page, browser }) => {
  const { path } = await invite(browser, "irene@e2e.test", true);
  await page.goto(path);
  await expect(page.getByText("Paola te invita a su mesa")).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText("Pathfinder 2e Remaster · 4 jugadores ya en la mesa")).toBeVisible();
  await expect(page.locator('input[name="emailDisplay"]')).not.toHaveValue("irene@e2e.test"); // masked

  const join = page.getByRole("button", { name: "Unirme a la mesa" });
  const confirm = page.locator('input[name="confirmPassword"]');
  const fill = async (second: string) => {
    await page.getByLabel("Tu nombre").fill("Irene");
    await page.locator('input[name="password"]').fill("una-clave-larga");
    await confirm.fill(second);
    await join.click();
  };
  await expect(async () => {
    await fill("otra-distinta");
    await expect(confirm).toHaveAttribute("aria-invalid", "true", { timeout: 5000 });
  }).toPass();
  await expect(page.getByRole("alert").filter({ hasText: "no coinciden" })).toBeVisible();
  await expect(page.getByLabel("Tu nombre")).toHaveValue("Irene");
  await fill("una-clave-larga");
  await page.waitForURL((url) => url.pathname === "/", { timeout: 60_000 });

  // She leaves the table again: other specs count Academia's players.
  const userId = (await (await page.request.get("/api/auth/session")).json()).user.id;
  await page.goto("/campaigns");
  const href = await page.locator("main").getByRole("link", { name: "Academia", exact: true }).getAttribute("href", { timeout: 90_000 });
  expect((await page.request.delete(`/api${href}/players`, { data: { userId } })).ok()).toBe(true);
});

test("an invitation without a campaign invites to the app", async ({ page, browser }) => {
  const { path, id } = await invite(browser, "solo@e2e.test", false);
  await page.goto(path);
  await expect(page.getByText("Paola te invita a DMuster")).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("button", { name: "Crear cuenta" })).toBeVisible();
  await revoke(browser, id);
});
