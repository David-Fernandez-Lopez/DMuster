/*
 * The sheet the colour-blind players review before the extended campaign palette is merged (RW-36):
 * every slot as a swatch with its number, for the default table and each colour-blind table, in
 * both themes, as it is and as protanopia, deuteranopia and tritanopia see it (Machado, full
 * severity, the same matrices the tests use). The twelve existing slots come first, the new ones
 * after a gap and with a dashed edge.
 *
 *   npx tsx scripts/design/campaignPaletteSheet.ts [size] [output.png]
 *
 * Reads `artifacts/rw36/palette.json`, written by `searchCampaignPalette.ts`. Default size 18,
 * default output `artifacts/shots/rw36/palette-<size>.png` (git-ignored).
 */
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { chromium } from "@playwright/test";

import { simulate, toLinear, type Vec3, type Vision } from "../../src/lib/colorScience";

const SIZE = Number(process.argv[2] ?? 18);
const OUT = process.argv[3] ?? join(__dirname, `../../artifacts/shots/rw36/palette-${SIZE}.png`);
const DATA: Record<string, { light: string[]; dark: string[] }> = JSON.parse(
  readFileSync(join(__dirname, "../../artifacts/rw36/palette.json"), "utf8"),
);

const TABLES = [
  ["default", "Tabla por defecto"],
  ["protan", "Modo protan"],
  ["deutan", "Modo deutan"],
  ["tritan", "Modo tritan"],
] as const;
const VISIONS: { vision: Vision; label: string }[] = [
  { vision: "normal", label: "Visión normal" },
  { vision: "protanopia", label: "Protanopía" },
  { vision: "deuteranopia", label: "Deuteranopía" },
  { vision: "tritanopia", label: "Tritanopía" },
];
const CARD = { light: "#f8f3ea", dark: "#1c2c24" };

/**
 * A colour as a given vision sees it.
 *
 * @param {string} css - An `oklch()` colour.
 * @param {Vision} vision - The vision.
 * @returns {string} `#rrggbb`.
 */
function seen(css: string, vision: Vision): string {
  const rgb: Vec3 = simulate(toLinear(css), vision);
  const channel = (v: number) => {
    const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, s)) * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${rgb.map(channel).join("")}`;
}

const html: string[] = [
  `<body style="margin:0;padding:16px;background:#101010;color:#ddd;font:13px system-ui,sans-serif;width:1500px">`,
  `<h1 style="font-size:18px;margin:0 0 4px">Colores de campaña: ${SIZE} casillas</h1>`,
  `<p style="margin:0 0 14px;color:#aaa">Las 12 primeras no cambian. Las nuevas (13–${SIZE}) llevan borde discontinuo. Cada panel muestra la misma tabla como la vería esa visión.</p>`,
];
for (const [table, label] of TABLES) {
  html.push(`<h2 style="font-size:15px;margin:18px 0 6px;color:#fff">${label}</h2>`);
  for (const theme of ["dark", "light"] as const) {
    const colours = DATA[`${table}:${SIZE}`][theme];
    html.push(`<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:8px">`);
    for (const { vision, label: visionLabel } of VISIONS) {
      const swatches = colours
        .map((css, i) => {
          const c = seen(css, vision);
          const ink = theme === "dark" ? "#f4efe6" : "#2c2519";
          return `<span style="display:inline-flex;flex-direction:column;align-items:center;gap:2px;margin:0 6px 6px 0"><span style="width:34px;height:34px;border-radius:50%;background:${c};border:2px ${i >= 12 ? "dashed" : "solid"} ${ink}"></span><span style="font-size:10px;color:${ink}">${i + 1}</span></span>`;
        })
        .join("");
      html.push(
        `<div style="background:${seen(CARD[theme], vision)};border:1px solid #333;border-radius:10px;padding:10px"><div style="font-size:11px;margin-bottom:8px;color:${theme === "dark" ? "#c9c2b4" : "#43382c"}">${visionLabel} · ${theme === "dark" ? "Bosque" : "Pergamino"}</div>${swatches}</div>`,
      );
    }
    html.push(`</div>`);
  }
}
html.push(`</body>`);

(async () => {
  mkdirSync(dirname(OUT), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1532, height: 900 } });
  await page.setContent(html.join("\n"));
  await page.screenshot({ path: OUT, fullPage: true });
  await browser.close();
  console.log(`[SHEET] ${OUT}`);
})();
