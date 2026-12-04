/*
 * The sheet the colour-blind players review before the v2 state tokens are merged (RW-06):
 * for every palette and theme, how critical (gold, star) and fumble (crimson, bolt) look
 * next to Tal vez and No, and how the five state-button fills look with their dark text,
 * as they are and as protanopia, deuteranopia and tritanopia see them (Machado, full
 * severity, the same matrices the tests use).
 *
 *   npx tsx scripts/design/stateTokensSheet.ts [output.png]
 *
 * It reads the tokens from src/app/globals.css, so the sheet always shows what ships.
 * Default output: artifacts/shots/rw06/crit-fumble-table.png (git-ignored).
 */
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { chromium } from "@playwright/test";

import { simulate, toLinear, type Vec3, type Vision } from "../../src/lib/colorScience";

type Theme = "light" | "dark";
type Palette = "normal" | "all" | "protan" | "deutan" | "tritan";
type Tokens = Record<string, Record<Theme, string>>;

const CSS = readFileSync(join(__dirname, "../../src/app/globals.css"), "utf8");
const OUT = process.argv[2] ?? join(__dirname, "../../artifacts/shots/rw06/crit-fumble-table.png");

const LABEL: Record<Palette, string> = {
  normal: "Colores por defecto (sin modo daltónico)",
  all: "Modo «No lo sé» (all)",
  protan: "Modo protan",
  deutan: "Modo deutan",
  tritan: "Modo tritan",
};
const VISIONS: { vision: Vision; label: string }[] = [
  { vision: "normal", label: "Visión normal" },
  { vision: "protanopia", label: "Protanopía" },
  { vision: "deuteranopia", label: "Deuteranopía" },
  { vision: "tritanopia", label: "Tritanopía" },
];
const FILLS = [
  ["s", "Sí"],
  ["o", "Online"],
  ["t", "Tal vez"],
  ["n", "No"],
  ["b", "Ocupado"],
] as const;

/**
 * Reads the `--color-*` tokens of the rule starting with `selector` (`light-dark(a, b)` or a single value).
 *
 * @param {string} selector - The exact selector text.
 * @returns {Tokens} Light and dark value per token.
 */
function readBlock(selector: string): Tokens {
  const start = CSS.indexOf(`${selector} {`);
  const body = CSS.slice(start, CSS.indexOf("\n}", start));
  const tokens: Tokens = {};
  for (const m of body.matchAll(/--color-([a-z-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/gi)) {
    tokens[m[1]] = { light: m[2], dark: m[3] };
  }
  for (const m of body.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6});/gi)) tokens[m[1]] = { light: m[2], dark: m[2] };
  return tokens;
}

/**
 * A colour as a given vision sees it.
 *
 * @param {string} hex - `#rrggbb`.
 * @param {Vision} vision - The vision.
 * @returns {string} `#rrggbb`.
 */
function seen(hex: string, vision: Vision): string {
  const rgb: Vec3 = simulate(toLinear(hex), vision);
  const channel = (v: number) => {
    const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, s)) * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${rgb.map(channel).join("")}`;
}

const STAR = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor"/></svg>`;
const BOLT = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="currentColor"/></svg>`;

const base = readBlock(":root");
const common = readBlock(":root[data-color-vision]");
const html: string[] = [
  `<body style="margin:0;padding:16px;background:#101010;color:#ddd;font:13px system-ui,sans-serif;width:1500px">`,
  `<h1 style="font-size:18px;margin:0 0 4px">Críticos, pifias y botones de estado: tokens v2 por modo daltónico</h1>`,
  `<p style="margin:0 0 14px;color:#aaa">Cada panel muestra los mismos elementos como los vería esa visión. Crítico: relleno con estrella. Pifia: borde discontinuo con rayo. Botones: relleno del estado con texto oscuro.</p>`,
];

for (const palette of Object.keys(LABEL) as Palette[]) {
  const tokens: Tokens =
    palette === "normal" ? base : { ...base, ...common, ...readBlock(`:root[data-color-vision="${palette}"]`) };
  html.push(`<h2 style="font-size:15px;margin:18px 0 6px;color:#fff">${LABEL[palette]}</h2>`);
  for (const theme of ["dark", "light"] as const) {
    html.push(`<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:8px">`);
    for (const { vision, label } of VISIONS) {
      const c = (name: string) => seen(tokens[name][theme], vision);
      const pill = (text: string, color: string, soft: string, icon: string, dashed: boolean) =>
        `<span style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:8px;font-weight:700;color:${color};background:${soft};border:1px ${dashed ? "dashed" : "solid"} ${color}">${icon}${text}</span>`;
      html.push(
        `<div style="background:${c("bg")};border:1px solid #333;border-radius:10px;padding:10px">`,
        `<div style="color:${c("ink-muted")};font-size:11px;margin-bottom:8px">${label} · ${theme === "dark" ? "Bosque" : "Pergamino"}</div>`,
        `<div style="display:flex;gap:6px;flex-wrap:wrap;background:${c("bg-elevated")};padding:8px;border-radius:8px;margin-bottom:8px">`,
        pill("Crítico", c("crit"), c("crit-soft"), STAR, false),
        pill("Tal vez", c("t"), c("t-soft"), "", false),
        pill("Pifia", c("fumble"), c("fumble-soft"), BOLT, true),
        pill("No", c("n"), c("n-soft"), "", false),
        `</div>`,
        `<div style="display:flex;gap:5px;flex-wrap:wrap">`,
        ...FILLS.map(
          ([state, text]) =>
            `<span style="padding:6px 9px;border-radius:8px;font-weight:700;color:${c("on-status")};background:${c(`${state}-fill`)}">${text}</span>`,
        ),
        `</div></div>`,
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
