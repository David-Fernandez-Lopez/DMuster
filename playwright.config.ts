import { defineConfig, devices } from "@playwright/test";

import { E2E_BASE_URL, E2E_PORT, E2E_SERVER_ENV } from "./e2e/env";

/**
 * End-to-end suite. `globalSetup` recreates and seeds the throwaway database
 * (scripts/e2e-db.sh), the `setup` project signs each seeded user in once, and
 * the specs reuse those sessions. The app runs as `next dev` on its own port
 * against that database, never the app's own.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/globalSetup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  // `next dev` compiles each route the first time it is visited (several seconds on a
  // cold start), so the 5 s default made first-visit assertions flaky.
  expect: { timeout: 15_000 },
  use: {
    baseURL: E2E_BASE_URL,
    locale: "es-ES",
    timezoneId: "Europe/Madrid",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: `npx next dev --port ${E2E_PORT}`,
    url: `${E2E_BASE_URL}/login`,
    reuseExistingServer: true,
    timeout: 180_000,
    env: E2E_SERVER_ENV,
  },
});
