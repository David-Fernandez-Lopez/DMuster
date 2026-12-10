/*
 * Sends the sample emails for real: `npm run mail:test -- you@example.com`.
 *
 * Uses the SMTP settings of the environment (.env: SMTP_HOST, SMTP_FROM, …) and AUTH_URL for the links and the logo, so the
 * message arrives exactly as a user would get it. Open it in Gmail and in Outlook and capture their own preview: that is the
 * check Chromium's renderings (`npm run mail:preview`) cannot stand in for. The links in the samples are examples and do not work.
 */
import "dotenv/config";

import { sendMail } from "../../src/lib/mailer";
import { buildSamples } from "./samples";

/** Sends each sample to the address given on the command line. */
async function main(): Promise<void> {
  const to = process.argv[2];
  if (!to || !to.includes("@")) {
    console.error("Usage: npm run mail:test -- you@example.com");
    process.exit(1);
  }
  const origin = process.env.AUTH_URL ?? "http://localhost:3000";
  for (const sample of buildSamples(origin)) {
    await sendMail({ to, subject: `[test] ${sample.subject}`, text: sample.text, html: sample.html });
    console.info(`[MAIL/TEST] Sent ${sample.name} to ${to}`);
  }
}

main().catch((error) => {
  console.error("[MAIL/TEST] Failed:", error);
  process.exit(1);
});
