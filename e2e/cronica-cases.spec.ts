import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";

import { storageStatePath } from "./env";

// CR-10 · the handoff's special cases, walked screen by screen in the viewer. The
// sample players of `?demo=` (development only) are the ones of the prototype's
// captures (2a–2f); Paola and Ana walk their real chronicle from the seed.
test.use({
  storageState: storageStatePath("paola"),
  viewport: { width: 405, height: 720 },
  reducedMotion: "reduce",
});
test.setTimeout(180_000); // pages compile on first visit in the dev server

type Walked = { card: string; text: string };

/**
 * Walks every screen of a chronicle with the → key, collecting each one's card
 * and text, and checking its accessibility: no serious or critical axe
 * violation, and every figure with a `role="img"` named by its number.
 *
 * @param {Page} page - The page.
 * @param {string} url - The viewer's URL (`p=1` first).
 * @returns {Promise<Walked[]>} The screens in order.
 */
async function walk(page: Page, url: string): Promise<Walked[]> {
  await page.goto(url);
  const viewer = page.getByTestId("cronica-viewer");
  await expect(viewer).toBeVisible();
  const total = Number(await page.getByRole("progressbar").getAttribute("aria-valuemax"));
  const screens: Walked[] = [];
  for (let pos = 1; pos <= total; pos += 1) {
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(pos));
    const card = (await viewer.getAttribute("data-card")) ?? "";
    screens.push({ card, text: await viewer.innerText() });

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .exclude("nextjs-portal")
      .analyze();
    const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(blocking.map((v) => `${card}: ${v.id} ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);

    // Every picture is named: a number's capital by "{figure} {word}", the rest by an aria-label or a title.
    const unnamed = await viewer.getByRole("img").evaluateAll((nodes) =>
      nodes
        .filter((n) => !n.getAttribute("aria-label") && !n.getAttribute("alt") && !n.querySelector("title"))
        .map((n) => n.outerHTML.slice(0, 120)),
    );
    expect({ card, unnamed }).toEqual({ card, unnamed: [] });
    if (pos < total) await page.keyboard.press("ArrowRight");
  }
  return screens;
}

const cardsOf = (screens: Walked[]) => screens.map((s) => s.card);
// The CSS uppercases some labels (innerText returns them so): compare in lower case.
const textOf = (screens: Walked[], card: string) => (screens.find((s) => s.card === card)?.text ?? "").toLowerCase();

test("base: the whole chronicle of 13 screens", async ({ page }) => {
  const screens = await walk(page, "/cronica/2026?demo=base&p=1");
  expect(cardsOf(screens)).toEqual(["1", "nac", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]);
});

test("no master: no «Tras la pantalla», and the chapters renumber themselves", async ({ page }) => {
  const screens = await walk(page, "/cronica/2026?demo=nomaster&p=1");
  expect(cardsOf(screens)).toEqual(["1", "nac", "2", "3", "5", "6", "7", "8", "9", "10", "11", "12"]);
  expect(textOf(screens, "10")).toContain("capítulo viii");
  expect(textOf(screens, "10")).toContain("tu título del año");
});

test("few games (< 5): the short list, with «pero aquí van tus momentos» and no percentage", async ({ page }) => {
  const screens = await walk(page, "/cronica/2026?demo=pocas&p=1");
  expect(cardsOf(screens)).toEqual(["1", "nac", "2", "3", "7", "10", "11", "12"]);
  const two = textOf(screens, "2");
  expect(two).toContain("este año la vida te tuvo lejos de la mesa");
  expect(two).toContain("pero aquí van tus momentos");
  expect(two).toMatch(/h de aventura en .+ \(\w\w\)\./);
  expect(two).not.toContain("%");
});

test("arrived mid-year: «Desde que llegaste en junio», % since arrival and a map that starts then", async ({ page }) => {
  const screens = await walk(page, "/cronica/2026?demo=mitad&p=1");
  expect(textOf(screens, "2")).toContain("desde que llegaste en junio");
  expect(textOf(screens, "2")).toContain("desde tu llegada");
  expect(textOf(screens, "5")).toContain("ene – may · aún no habías llegado");
});

test("no dice data: no «Los dados» and no «La noche más loca»", async ({ page }) => {
  const screens = await walk(page, "/cronica/2026?demo=sindados&p=1");
  expect(cardsOf(screens)).not.toContain("8");
  expect(cardsOf(screens)).not.toContain("9");
  expect(cardsOf(screens)).toContain("10");
});

test("no games: cover, prologue and epilogue only, with their own words", async ({ page }) => {
  const screens = await walk(page, "/cronica/2026?demo=cero&p=1");
  expect(cardsOf(screens)).toEqual(["1", "nac", "12"]);
  expect(textOf(screens, "1")).toContain("este año la mesa te echó de menos. aun así, tu crónica tiene una página.");
  expect(textOf(screens, "12")).toContain("te esperamos en 2027");
  expect(textOf(screens, "12")).toContain("este año no coincidimos en la mesa, pero tu silla sigue ahí, con tu nombre.");
});

test("ties: campaign, month and company are named together", async ({ page }) => {
  const screens = await walk(page, "/cronica/2026?demo=empate&p=1");
  expect(textOf(screens, "3")).toContain("partidas cada una");
  expect(textOf(screens, "3")).toContain("empate en lo más alto");
  expect(textOf(screens, "5")).toContain("marzo y octubre");
  expect(textOf(screens, "5")).toContain("empatados con 6 partidas cada uno");
  expect(textOf(screens, "7")).toContain("a partes iguales");
});

for (const user of ["paola", "ana"] as const) {
  test.describe(`real chronicle of ${user}`, () => {
    test.use({ storageState: storageStatePath(user) });

    test("walks all its screens with no serious accessibility violation", async ({ page }) => {
      const screens = await walk(page, "/cronica/2026?p=1");
      expect(screens.length).toBeGreaterThanOrEqual(3);
      expect(cardsOf(screens)[0]).toBe("1");
      expect(cardsOf(screens).at(-1)).toBe("12");
    });
  });
}

test("the API of a real chronicle carries nobody's email or id but the player's", async ({ request }) => {
  const response = await request.get("/api/cronica/2026");
  expect(response.status()).toBe(200);
  const body = await response.text();
  const ownId = (JSON.parse(body) as { data: { player: { id: string } } }).data.player.id;
  const others = body.replaceAll(ownId, "");
  expect(others).not.toMatch(/@e2e\.test/);
  expect(others).not.toMatch(/[a-z0-9]{24,}/); // a cuid: the id of anyone else
});
