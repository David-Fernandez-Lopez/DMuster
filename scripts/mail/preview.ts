/*
 * Previews of the emails for a PR: `npm run mail:preview`.
 *
 * Renders every sample message (scripts/mail/samples.ts) into artifacts/mail/<name>.html and takes captures of each at 600 and
 * 375 px wide: normally, and "as Gmail/Outlook leave it" — images blocked and every <style> and <head> rule dropped (the
 * template has none to lose, which is the point). The logo is read from public/icons (in a real message it is an inline attachment).
 *
 * These are Chromium's renderings, not Gmail's or Outlook's own: for those, send the real messages with `npm run mail:test`.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { chromium } from "@playwright/test";

import { buildSamples } from "./samples";

const ORIGIN = "https://dmuster.example";
const OUT = path.join("artifacts", "mail");

/** Renders and captures every sample. */
async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const logo = readFileSync(path.join("public", "icons", "icon-192.png"));
  const browser = await chromium.launch();
  try {
    for (const sample of buildSamples(ORIGIN)) {
      writeFileSync(path.join(OUT, `${sample.name}.html`), sample.html);
      writeFileSync(path.join(OUT, `${sample.name}.txt`), `Subject: ${sample.subject}\n\n${sample.text}\n`);
      for (const width of [600, 375]) {
        for (const mode of ["normal", "blocked"] as const) {
          const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
          const page = await context.newPage();
          // The logo travels as an inline `cid:` attachment; here it is the file itself (or a dead address when images are blocked).
          const src = mode === "blocked" ? "https://images-blocked.invalid/logo.png" : `data:image/png;base64,${logo.toString("base64")}`;
          await page.route("https://images-blocked.invalid/**", (route) => route.abort());
          const html = sample.html.replace("cid:dmuster-logo", src);
          await page.setContent(mode === "blocked" ? html.replace(/<style[\s\S]*?<\/style>/gi, "") : html);
          await page.screenshot({ path: path.join(OUT, `${sample.name}-${width}-${mode}.png`), fullPage: true });
          await context.close();
        }
      }
    }
    console.info(`[MAIL/PREVIEW] Captures written to ${OUT}/`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("[MAIL/PREVIEW] Failed:", error);
  process.exit(1);
});
