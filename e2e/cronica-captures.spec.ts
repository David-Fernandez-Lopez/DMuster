import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// CR-10 · the 39 reference captures of docs/cronica/capturas/ with the new one next to
// each. Off unless asked (`CAPTURES=1 npx playwright test e2e/cronica-captures.spec.ts`):
// it writes artifacts/shots/cr10/ (pairs and tabla.md) and compares nothing it fails on.
test.skip(!process.env.CAPTURES, "CAPTURES=1 to regenerate the comparison with the references");
test.use({
  storageState: storageStatePath("paola"),
  viewport: { width: 405, height: 720 },
  deviceScaleFactor: 2,
  reducedMotion: "reduce",
});
test.setTimeout(900_000);
// The dev server compiles each route on first visit: allow for it.
expect.configure({ timeout: 30_000 });

const REFERENCES = path.join(process.cwd(), "docs/cronica/capturas");
const OUT = path.join(process.cwd(), "artifacts/shots/cr10");

type Shot =
  | { name: string; kind: "viewer"; variant: string; card: string }
  | { name: string; kind: "image"; variant: string; card: string };

/** Position of each screen in the image endpoint (`p=`), by sample player. */
const base = (name: string, card: string): Shot => ({ name, kind: "viewer", variant: "base", card });
const image = (name: string, card: string, variant = "base"): Shot => ({ name, kind: "image", variant, card });
const viewer = (name: string, variant: string, card: string): Shot => ({ name, kind: "viewer", variant, card });

const SHOTS: Shot[] = [
  // 1a: the viewer, Lucía (base)
  base("1a-portada", "1"),
  base("1a-prologo-solo-2026", "nac"),
  base("1a-i-en-la-mesa", "2"),
  base("1a-ii-tu-campana-del-ano", "3"),
  base("1a-iii-tras-la-pantalla", "4"),
  base("1a-iv-tu-ano-de-un-vistazo", "5"),
  base("1a-v-la-racha", "6"),
  base("1a-vi-compania-de-mesa", "7"),
  base("1a-vii-los-dados", "8"),
  base("1a-viii-la-noche-mas-loca", "9"),
  base("1a-ix-tu-titulo-del-ano", "10"),
  base("1a-x-la-mesa-entera", "11"),
  base("1a-epilogo", "12"),
  // 1b: the 1080 × 1920 image, Lucía
  image("1b-imagen-portada", "1"),
  image("1b-imagen-prologo", "nac"),
  image("1b-imagen-i-en-la-mesa", "2"),
  image("1b-imagen-ii-tu-campana-del-ano", "3"),
  image("1b-imagen-iii-tras-la-pantalla", "4"),
  image("1b-imagen-iv-tu-ano-de-un-vistazo", "5"),
  image("1b-imagen-v-la-racha", "6"),
  image("1b-imagen-vi-compania-de-mesa", "7"),
  image("1b-imagen-vii-los-dados", "8"),
  image("1b-imagen-viii-la-noche-mas-loca", "9"),
  image("1b-imagen-ix-tu-titulo-del-ano", "10"),
  image("1b-imagen-x-la-mesa-entera", "11"),
  image("1b-imagen-epilogo", "12"),
  image("1b-imagen-resumen", "resumen"),
  // 2a–2f: the special cases
  viewer("2a-ii-tu-campana-del-ano", "nomaster", "3"),
  viewer("2a-viii-tu-titulo-del-ano", "nomaster", "10"),
  viewer("2b-i-en-la-mesa", "pocas", "2"),
  viewer("2b-iii-compania-de-mesa", "pocas", "7"),
  viewer("2c-i-en-la-mesa", "mitad", "2"),
  viewer("2c-iii-tu-ano-de-un-vistazo", "mitad", "5"),
  image("2d-imagen-resumen", "resumen", "sindados"),
  viewer("2d-vi-tu-titulo-del-ano", "sindados", "10"),
  viewer("2e-epilogo", "cero", "12"),
  viewer("2e-portada", "cero", "1"),
  viewer("2f-ii-tu-campana-del-ano", "empate", "3"),
  viewer("2f-iv-tu-ano-de-un-vistazo", "empate", "5"),
];

/** The screens of each sample player the images are taken from (the handoff's `screenList`). */
const LISTS: Record<string, string[]> = {
  base: ["1", "nac", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
  sindados: ["1", "nac", "2", "3", "4", "5", "6", "7", "10", "11", "12"],
};

/**
 * Opens the viewer at a screen of a sample player and returns its picture.
 *
 * @param {Page} page - The page.
 * @param {string} variant - Sample player.
 * @param {string} card - The screen to stop at.
 * @returns {Promise<Buffer>} The viewport's PNG (810 × 1440).
 */
async function shootViewer(page: Page, variant: string, card: string): Promise<Buffer> {
  await page.goto(`/cronica/2026?demo=${variant}&p=1`);
  const screen = page.getByTestId("cronica-viewer");
  await expect(screen).toBeVisible();
  for (let step = 0; step < 16 && (await screen.getAttribute("data-card")) !== card; step += 1) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
  }
  await expect(screen).toHaveAttribute("data-card", card);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  return page.screenshot({ type: "png" });
}

/**
 * The image endpoint's PNG of a screen of a sample player.
 *
 * @param {Page} page - The page (its session is the request's).
 * @param {string} variant - Sample player.
 * @param {string} card - The screen (`resumen` or a card id of the player's list).
 * @returns {Promise<Buffer>} The 1080 × 1920 PNG.
 */
async function shootImage(page: Page, variant: string, card: string): Promise<Buffer> {
  // The endpoint asks by position in the player's list (`screenList`).
  const pos = card === "resumen" ? "resumen" : String(LISTS[variant].indexOf(card) + 1);
  const response = await page.request.get(`/api/cronica/2026/imagen?p=${pos}&demo=${variant}`);
  expect(response.status(), `${variant} ${card}`).toBe(200);
  return Buffer.from(await response.body());
}

/**
 * Mean difference (0–100 %) between two pictures once both are drawn at
 * 405 × 720, over all channels. A rough "how alike", not a verdict.
 *
 * @param {Page} page - Any page, used as a canvas.
 * @param {string} a - First picture as a data URL.
 * @param {string} b - Second picture as a data URL.
 * @returns {Promise<number>} The difference in percent.
 */
async function difference(page: Page, a: string, b: string): Promise<number> {
  return page.evaluate(
    async ([x, y]) => {
      const load = async (src: string) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 405;
        canvas.height = 720;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, 405, 720);
        return ctx.getImageData(0, 0, 405, 720).data;
      };
      const [da, db] = [await load(x), await load(y)];
      let sum = 0;
      for (let i = 0; i < da.length; i += 4) sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      return (sum / ((da.length / 4) * 3 * 255)) * 100;
    },
    [a, b] as [string, string],
  );
}

/** Known, intended differences with a reference (decisions of earlier tickets). */
const DELIBERATE: Record<string, string> = {
  "1a-ix-tu-titulo-del-ano": "título de arquetipo en forma neutra (CR-03)",
  "1b-imagen-ix-tu-titulo-del-ano": "título de arquetipo en forma neutra (CR-03)",
  "1b-imagen-resumen": "subtítulo del arquetipo en forma neutra (CR-03)",
  "2a-viii-tu-titulo-del-ano": "título de arquetipo en forma neutra (CR-03)",
  "2d-vi-tu-titulo-del-ano": "título de arquetipo en forma neutra (CR-03)",
  "2d-imagen-resumen": "subtítulo del arquetipo en forma neutra (CR-03)",
  "2e-epilogo": "sin «Ver resumen»: quien no tiene partidas no tiene resumen (CR-08)",
};

test("the 39 captures, each beside its reference", async ({ page }) => {
  mkdirSync(OUT, { recursive: true });
  const rows: string[] = [];
  const dataUrl = (type: string, buffer: Buffer) => `data:${type};base64,${buffer.toString("base64")}`;

  for (const [index, shot] of SHOTS.entries()) {
    const png = shot.kind === "viewer" ? await shootViewer(page, shot.variant, shot.card) : await shootImage(page, shot.variant, shot.card);
    writeFileSync(path.join(OUT, `${shot.name}.png`), png);
    const reference = dataUrl("image/jpeg", readFileSync(path.join(REFERENCES, `${shot.name}.jpg`)));
    const fresh = dataUrl("image/png", png);

    const pair = await page.context().newPage();
    await pair.setViewportSize({ width: 840, height: 740 });
    await pair.setContent(
      `<body style="margin:0;background:#2b2b2b;color:#ddd;font:12px sans-serif"><div style="display:flex;gap:10px;padding:10px 10px 0"><div><img src="${reference}" style="width:405px;display:block"><p>referencia</p></div><div><img src="${fresh}" style="width:405px;display:block"><p>nueva</p></div></div></body>`,
    );
    await pair.screenshot({ path: path.join(OUT, `cmp-${shot.name}.png`), fullPage: true });
    const diff = await difference(pair, reference, fresh);
    await pair.close();

    const kind = shot.kind === "viewer" ? "visor 405 × 720" : "imagen 1080 × 1920";
    const status = DELIBERATE[shot.name] ? `deliberado: ${DELIBERATE[shot.name]}` : diff < 4 ? "igual" : "REVISAR";
    rows.push(`| ${index + 1} | \`${shot.name}\` | ${kind} | \`${shot.variant}\` · pantalla \`${shot.card}\` | ${diff.toFixed(2)} % | ${status} | \`cmp-${shot.name}.png\` |`);
  }

  writeFileSync(
    path.join(OUT, "tabla.md"),
    ["| # | Referencia | Qué es | Jugador · pantalla | Diferencia media | Estado | Hoja (referencia \\| nueva) |", "|---|---|---|---|---|---|---|", ...rows, ""].join("\n"),
  );
  expect(rows).toHaveLength(39);
});
