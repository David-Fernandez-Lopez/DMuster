// Shared settings for the end-to-end suite, the e2e seed and the screenshot
// script. Everything here points at a throwaway MySQL container
// (scripts/e2e-db.sh), never at the app's database.

export const E2E_DB_PORT = 33100;
export const E2E_DB_NAME = "dmuster_e2e";
export const E2E_DATABASE_URL = `mysql://root:e2e@127.0.0.1:${E2E_DB_PORT}/${E2E_DB_NAME}`;

export const E2E_PORT = 3100;
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

/** Fixed, public password of every seeded e2e account (test data only). */
export const E2E_PASSWORD = "e2e-password-123";

/** Seeded accounts the tests sign in as. */
export const E2E_USERS = {
  /** DM of two campaigns, player in others. */
  paola: { email: "paola@e2e.test", name: "Paola" },
  /** Player only. */
  ana: { email: "ana@e2e.test", name: "Ana" },
} as const;

export type E2eUser = keyof typeof E2E_USERS;

/** Where the setup project stores each user's signed-in browser state. */
export function storageStatePath(user: E2eUser): string {
  return `e2e/.auth/${user}.json`;
}

/** Environment the Next.js dev server runs with during the suite. */
export const E2E_SERVER_ENV: Record<string, string> = {
  DATABASE_URL: E2E_DATABASE_URL,
  AUTH_URL: E2E_BASE_URL,
  AUTH_SECRET: "e2e-only-secret-not-used-anywhere-else-0123456789",
  APP_TIMEZONE: "Europe/Madrid",
  DEFAULT_LOCALE: "es",
  // The Crónica is open for the whole suite (entry period, far from ending).
  CRONICA_2026_OPENS_AT: "2026-01-01T00:00:00+01:00",
  CRONICA_2026_CLOSES_AT: "2099-01-01T00:00:00+01:00",
  // The Crónica's image renderer photographs the dev server itself.
  CRONICA_RENDER_ORIGIN: `http://127.0.0.1:${E2E_PORT}`,
  // Mail stays off: no SMTP in the suite.
  SMTP_HOST: "",
  SMTP_FROM: "",
};
