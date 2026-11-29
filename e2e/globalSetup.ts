import { execFileSync } from "node:child_process";

/**
 * Recreates, migrates and seeds the throwaway e2e database before the suite,
 * so every run starts from the same data. Set E2E_SKIP_DB=1 to reuse the
 * current one (faster when iterating on a spec).
 */
export default function globalSetup(): void {
  if (process.env.E2E_SKIP_DB === "1") return;
  execFileSync("bash", ["scripts/e2e-db.sh", "up"], { stdio: "inherit" });
}
