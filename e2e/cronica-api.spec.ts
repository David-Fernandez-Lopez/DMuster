import { test, expect } from "@playwright/test";

import { storageStatePath } from "./env";

// CR-03: GET /api/cronica/2026 serves the signed-in user's own year, built from
// the seeded autumn of play (open outside production until CR-09).

test.describe("as Ana", () => {
  test.use({ storageState: storageStatePath("ana") });

  test("returns her own chronicle with real figures", async ({ request }) => {
    const response = await request.get("/api/cronica/2026");
    expect(response.status()).toBe(200);
    const { data } = await response.json();

    expect(data.player.name).toBe("Ana");
    expect(data.player.games).toBeGreaterThan(0);
    expect(data.player.camps.map((c: { tag: string }) => c.tag)).toContain("AC");
    expect(data.player.arch).not.toBeNull();
    expect(data.group.meetings).toBeGreaterThan(0);
    expect(data.campaigns.AC.name).toBe("Academia");
    expect(JSON.stringify(data)).not.toMatch(/cancelCause|forced/);
  });

  test("cannot ask for someone else's", async ({ request }) => {
    const response = await request.get("/api/cronica/2026?userId=someone-else&user=paola");
    const { data } = await response.json();
    expect(data.player.name).toBe("Ana");
  });
});

test("answers 401 without a session", async ({ playwright, baseURL }) => {
  const anonymous = await playwright.request.newContext({ baseURL });
  const response = await anonymous.get("/api/cronica/2026");
  expect(response.status()).toBe(401);
  await anonymous.dispose();
});
