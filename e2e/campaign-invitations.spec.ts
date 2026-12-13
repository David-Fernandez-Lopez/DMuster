import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// RW-33 · invitations from the campaign: «Invitar a la mesa» creates one with the campaign, the Jugadores tab lists them with
// resend and cancel, an accepted one shows who joined, and the API checks the master's rights. Works on Academia (Paola DM, Ana a
// player) and leaves it as it found it.
test.setTimeout(240_000); // pages compile on first visit in the dev server
test.describe.configure({ mode: "serial" });
test.use({ storageState: storageStatePath("paola"), viewport: { width: 390, height: 900 } });

/** Opens Academia's players tab and returns its path. */
async function openPlayers(page: Page): Promise<string> {
  await page.goto("/campaigns");
  const href = (await page.locator("main").getByRole("link", { name: "Academia", exact: true }).first().getAttribute("href", { timeout: 90_000 }))!;
  await page.goto(`${href}/players`);
  await expect(page.getByRole("heading", { name: /^En la mesa/ })).toBeVisible({ timeout: 90_000 });
  return href;
}

/** Opens the «Invitar a la mesa» panel (retrying until the page has hydrated) and creates an invitation; returns its link. */
async function invite(page: Page, email: string): Promise<string> {
  await expect(async () => {
    await page.getByRole("button", { name: "Invitar a la mesa" }).click();
    await expect(page.getByRole("dialog", { name: "Invitar a la mesa" })).toBeVisible({ timeout: 1000 });
  }).toPass();
  const panel = page.getByRole("dialog", { name: "Invitar a la mesa" });
  await panel.getByLabel("Correo electrónico").fill(email);
  await panel.getByRole("button", { name: "Crear invitación" }).click();
  const link = panel.getByRole("textbox", { name: "Enlace de invitación" });
  await expect(link).toBeVisible({ timeout: 60_000 });
  return (await link.inputValue())!;
}

const trigger = (page: Page, email: string) => page.getByRole("button", { name: `Acciones de la invitación a ${email}` });

test("creates it from the panel, resends it as a new link and cancels it", async ({ page, browser }) => {
  const email = "nueva@e2e.test";
  const base = await openPlayers(page);
  const first = await invite(page, email);
  await page.screenshot({ path: "artifacts/shots/rw33/panel.png" });
  await page.keyboard.press("Escape");

  // Pending in the tab's own card.
  const card = page.getByRole("region", { name: "Invitaciones" });
  await expect(card.getByRole("heading", { name: /Pendientes · 1/ })).toBeVisible({ timeout: 60_000 });
  await expect(card.getByRole("listitem").filter({ hasText: email })).toContainText("Caduca en 7 días");
  await page.screenshot({ path: "artifacts/shots/rw33/tab.png", fullPage: true });

  // The link names the table.
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guestPage = await guest.newPage();
  await guestPage.goto(first);
  await expect(guestPage.getByText("Paola te invita a su mesa")).toBeVisible({ timeout: 90_000 });

  // Resending asks first and gives a new link; the old one is dead.
  await trigger(page, email).click();
  await page.getByRole("menuitem", { name: "Reenviar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reenviar", exact: true }).click();
  const fresh = await page.getByRole("dialog", { name: "Enlace nuevo" }).getByRole("textbox", { name: "Enlace de invitación" }).inputValue();
  expect(fresh).not.toBe(first);
  await guestPage.reload();
  await expect(guestPage.getByText("Paola te invita a su mesa")).toHaveCount(0);
  await guest.close();
  await page.keyboard.press("Escape");

  // Cancelling asks first, and the row folds away as cancelled.
  await trigger(page, email).click();
  await page.getByRole("menuitem", { name: "Cancelar invitación", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar invitación", exact: true }).click();
  await expect(trigger(page, email)).toHaveCount(0, { timeout: 60_000 });
  await card.getByRole("button", { name: /^Caducadas y canceladas/ }).click();
  // Two rows: the first link (cancelled when it was resent) and the fresh one just cancelled.
  const closed = card.getByRole("listitem").filter({ hasText: email });
  await expect(closed).toHaveCount(2);
  await expect(closed.filter({ hasText: "Cancelada" })).toHaveCount(2);
  expect(base).toContain("/campaigns/");
});

test("an accepted invitation shows who joined, and the profile only makes invitations without a campaign", async ({ page, browser }) => {
  const email = "irene.cv@e2e.test";
  const base = await openPlayers(page);
  const link = await invite(page, email);
  await page.keyboard.press("Escape");

  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const guestPage = await guest.newPage();
  let joinedId = "";
  try {
    await guestPage.goto(link);
    await expect(guestPage.getByLabel("Tu nombre")).toBeVisible({ timeout: 90_000 });
    await expect(async () => {
      await guestPage.getByLabel("Tu nombre").fill("Irene");
      await guestPage.locator('input[name="password"]').fill("una-clave-larga");
      await guestPage.locator('input[name="confirmPassword"]').fill("una-clave-larga");
      await guestPage.getByRole("button", { name: "Unirme a la mesa" }).click();
      await guestPage.waitForURL((url) => url.pathname === "/", { timeout: 8000 });
    }).toPass();
    joinedId = (await (await guestPage.request.get("/api/auth/session")).json()).user.id;

    await page.reload();
    const card = page.getByRole("region", { name: "Invitaciones" });
    await card.getByRole("button", { name: /^Aceptadas/ }).click();
    await expect(card.getByRole("listitem").filter({ hasText: email })).toContainText("Aceptada · Irene", { timeout: 60_000 });

    // The profile keeps the history (with the campaign) but its form has no campaign or role.
    await page.goto("/profile");
    await expect(page.getByRole("heading", { name: "Invitaciones" })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByLabel("Campaña")).toHaveCount(0);
    await expect(page.getByText("usa su pestaña Jugadores")).toBeVisible();
  } finally {
    // She leaves the table again: other specs count Academia's players.
    if (joinedId) await page.request.delete(`/api${base}/players`, { data: { userId: joinedId } });
    await guest.close();
  }
});

test("only a master may create, list, resend or cancel them: the API says so", async ({ browser, page }) => {
  const base = await openPlayers(page);
  const campaignId = base.split("/").pop()!;
  const sent = await page.request.post("/api/invitations", { data: { email: "permisos@e2e.test", campaignId, role: "PLAYER" } });
  expect(sent.status()).toBe(201);
  const created = (await sent.json()).data;
  // The e2e stack has no SMTP: nothing is emailed and the response says so (RW-34).
  expect(created.emailSent).toBeNull();
  const invitationId = created.invitation.id as string;

  const ana = await browser.newContext({ storageState: storageStatePath("ana") });
  try {
    const request = ana.request;
    // Ana is only a player there.
    expect((await request.post("/api/invitations", { data: { email: "otra@e2e.test", campaignId, role: "PLAYER" } })).status()).toBe(403);
    expect((await request.post(`/api/invitations/${invitationId}/regenerate`)).status()).toBe(403);
    expect((await request.delete(`/api/invitations/${invitationId}`)).status()).toBe(403);
    const anaPage = await ana.newPage();
    await anaPage.goto(`${base}/players`);
    await expect(anaPage.getByRole("heading", { name: /^En la mesa/ })).toBeVisible({ timeout: 90_000 });
    await expect(anaPage.getByRole("region", { name: "Invitaciones" })).toHaveCount(0);
  } finally {
    await ana.close();
    await page.request.delete(`/api/invitations/${invitationId}`);
  }
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`${colorScheme}: the panel and the tab pass axe`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await openPlayers(page);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include("main").analyze();
    expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await expect(async () => {
      await page.getByRole("button", { name: "Invitar a la mesa" }).click();
      await expect(page.getByRole("dialog", { name: "Invitar a la mesa" })).toBeVisible({ timeout: 1000 });
    }).toPass();
    // The panel fades in (150 ms even with reduced motion): axe must not measure it half transparent.
    await page.waitForTimeout(500);
    const panel = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include('[role="dialog"]').analyze();
    expect(panel.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });
}
