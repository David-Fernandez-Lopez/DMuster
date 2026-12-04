import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// CR-10 · every screen of every sample player fits its 405 × 720 page in Spanish and in
// English, and the Spanish source still fits with its texts 30 % longer: that is the room
// the handoff asks for so a longer translation never breaks a screen. Uses the
// development-only test page `/cronica/prueba`.
test.use({
  storageState: storageStatePath("paola"),
  viewport: { width: 900, height: 900 },
  reducedMotion: "reduce",
});
test.setTimeout(240_000); // pages compile on first visit in the dev server

const VARIANTS = ["base", "nomaster", "pocas", "mitad", "sindados", "cero", "empate"] as const;
const LANGS = ["es", "en"] as const;
// 0.3 = the handoff's 30 %. A larger FIT_GROW is a control: the check must then fail.
const GROW = Number(process.env.FIT_GROW ?? 0.3);

type Overflow = { card: string; problems: string[] };

/**
 * Measures every screen of the test page: whether the content stays inside the
 * page box (vertically and sideways) and above the folio. With `grow`, the text
 * of every phrase, word and note is first made that much longer (repeating its
 * own letters), which is what a longer translation does.
 *
 * @param {Page} page - The test page.
 * @param {number} grow - 0 for none, 0.3 for 30 % longer texts.
 * @returns {Promise<Overflow[]>} The screens that do not fit, with what is wrong.
 */
async function measure(page: Page, grow: number): Promise<Overflow[]> {
  return page.evaluate((factor) => {
    const out: { card: string; problems: string[] }[] = [];
    for (const section of document.querySelectorAll<HTMLElement>("[data-testid^='card-']")) {
      const card = section.dataset.testid!.replace("card-", "");
      const pin = section.querySelector<HTMLElement>("[class*='__pin']");
      const center = section.querySelector<HTMLElement>("[class*='__center']");
      const folio = section.querySelector<HTMLElement>("[class*='__folio']");
      if (!pin || !center || !folio) continue;

      if (factor > 0) {
        // Only prose is stretched; digits (the capitals) do not change with the language.
        const walker = document.createTreeWalker(center, NodeFilter.SHOW_TEXT);
        const nodes: Text[] = [];
        while (walker.nextNode()) nodes.push(walker.currentNode as Text);
        for (const node of nodes) {
          const text = node.data;
          const letters = text.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, "");
          if (letters.length < 4) continue;
          const extra = Math.ceil(text.length * factor);
          node.data = text + text.trim().slice(0, extra).padEnd(extra, "a");
        }
      }

      const problems: string[] = [];
      if (pin.scrollHeight > pin.clientHeight + 1) problems.push(`taller than its page by ${pin.scrollHeight - pin.clientHeight}px`);
      if (pin.scrollWidth > pin.clientWidth + 1) problems.push(`wider than its page by ${pin.scrollWidth - pin.clientWidth}px`);
      for (const child of Array.from(center.querySelectorAll<HTMLElement>("*"))) {
        const box = child.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const pinBox = pin.getBoundingClientRect();
        if (box.left < pinBox.left - 1 || box.right > pinBox.right + 1) {
          problems.push(`${child.tagName.toLowerCase()} leaves the page sideways`);
          break;
        }
      }
      const lowest = Math.max(0, ...Array.from(center.children).map((c) => c.getBoundingClientRect().bottom));
      if (lowest > folio.getBoundingClientRect().top + 1) problems.push("content runs over the folio");
      if (problems.length) out.push({ card, problems });
    }
    return out;
  }, grow);
}

for (const lang of LANGS) {
  for (const variant of VARIANTS) {
    test(`${variant} in ${lang}: every screen fits${lang === "es" ? ", also with its text 30 % longer" : ""}`, async ({ page }) => {
      await page.goto(`/cronica/prueba?v=${variant}&lang=${lang}`);
      await expect(page.locator("[data-testid^='card-']").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      expect({ lang, variant, normal: await measure(page, 0) }).toEqual({ lang, variant, normal: [] });
      if (lang === "es") expect({ lang, variant, longer: await measure(page, GROW) }).toEqual({ lang, variant, longer: [] });
    });
  }
}
