import { execFileSync } from "node:child_process";

import { E2E_DATABASE_URL } from "./env";

/**
 * Runs a SQL script on the throwaway e2e database, for the few specs that must put rows back where they were so they can
 * run again on the same data (`E2E_SKIP_DB=1`). It goes through `prisma db execute` (Playwright cannot load the generated
 * Prisma client, and this needs no other driver). Like the seed, it refuses anything but a local database whose name ends
 * in `_e2e`. Only for fixed, trusted SQL written in the spec: never interpolate input into it.
 *
 * @param {string} sql - The script.
 * @throws {Error} If the URL is not a local `*_e2e` database, or the script fails.
 */
export function e2eExecute(sql: string): void {
  const url = new URL(E2E_DATABASE_URL);
  const database = url.pathname.replace(/^\//, "");
  const local = url.hostname === "127.0.0.1" || url.hostname === "localhost";
  if (!local || !database.endsWith("_e2e")) {
    throw new Error(`Refusing to touch ${url.hostname}/${database}: only a local *_e2e database.`);
  }
  execFileSync("npx", ["prisma", "db", "execute", "--stdin"], {
    input: sql,
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
    stdio: ["pipe", "ignore", "pipe"],
  });
}
