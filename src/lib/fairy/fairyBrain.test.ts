import { AWAY_MAX_MS, AWAY_MIN_MS, PERCH_MAX_MS, PERCH_MIN_MS } from "./fairyConfig";
import { awayMs, nextIntent, perchRestMs, type FairyContext } from "./fairyBrain";
import {
  LOGO_PERCH,
  PANEL_PERCH,
  isPerchUsable,
  parsePerchAt,
  parsePerchSide,
  perchPoint,
  pickPerch,
  type PerchCandidate,
} from "./perches";

// FA-01 · the fairy's rules: she never flies with reduced motion, never follows on touch, never lands twice in a row on
// the same perch, goes to the logo while a modal is open, sits on an edge without covering it, and only on perches she can
// actually see.

const VIEWPORT = { width: 1280, height: 800 };
const SIZE = 48;

/**
 * A perch for the tests.
 *
 * @param {string} name
 * @param {Partial<PerchCandidate>} extra
 * @returns {PerchCandidate}
 */
function perch(name: string, extra: Partial<PerchCandidate> = {}): PerchCandidate {
  return { name, side: "top-right", at: null, box: { left: 100, top: 300, width: 400, height: 200 }, inNav: false, ...extra };
}

const LOGO = perch(LOGO_PERCH, { inNav: true, box: { left: 20, top: 20, width: 100, height: 28 } });
const FRAME = perch("calendar-frame");
const HEADER = perch("page-header");

/**
 * A context for the tests, with sensible defaults.
 *
 * @param {Partial<FairyContext>} extra
 * @returns {FairyContext}
 */
function ctx(extra: Partial<FairyContext> = {}): FairyContext {
  return {
    perches: [LOGO, FRAME, HEADER],
    lastPerch: null,
    finePointer: true,
    cursor: { x: 600, y: 400 },
    reducedMotion: false,
    modalOpen: false,
    viewport: VIEWPORT,
    ...extra,
  };
}

describe("nextIntent", () => {
  it("never flies with reduced motion: she appears on the logo", () => {
    for (let i = 0; i < 50; i += 1) {
      expect(nextIntent(ctx({ reducedMotion: true }), Math.random)).toEqual({ kind: "settle", perch: LOGO });
    }
    expect(nextIntent(ctx({ reducedMotion: true, perches: [FRAME] }), Math.random)).toEqual({ kind: "hide" });
  });

  it("sits on the open panel's header while there is one (FA-03), then stays", () => {
    const panel = perch(PANEL_PERCH, { side: "start", inOverlay: true, box: { left: 900, top: 100, width: 44, height: 44 } });
    const perches = [LOGO, FRAME, HEADER, panel];
    expect(nextIntent(ctx({ modalOpen: true, perches, lastPerch: LOGO_PERCH }), () => 0)).toEqual({ kind: "fly", perch: panel });
    expect(nextIntent(ctx({ modalOpen: true, perches, lastPerch: PANEL_PERCH }), () => 0).kind).toBe("stay");
    // Reduced motion: still on the logo, nothing flies.
    expect(nextIntent(ctx({ modalOpen: true, perches, reducedMotion: true }), () => 0)).toEqual({ kind: "settle", perch: LOGO });
  });

  it("goes to the logo while a modal is open, then stays", () => {
    expect(nextIntent(ctx({ modalOpen: true, lastPerch: "calendar-frame" }), () => 0)).toEqual({ kind: "fly", perch: LOGO });
    expect(nextIntent(ctx({ modalOpen: true, lastPerch: LOGO_PERCH }), () => 0).kind).toBe("stay");
  });

  it("sometimes follows a fine pointer", () => {
    expect(nextIntent(ctx(), () => 0).kind).toBe("follow");
    expect(nextIntent(ctx(), () => 0.99).kind).toBe("fly");
  });

  it("never follows on touch, nor a cursor that has not moved", () => {
    expect(nextIntent(ctx({ finePointer: false }), () => 0).kind).not.toBe("follow");
    expect(nextIntent(ctx({ cursor: null }), () => 0).kind).not.toBe("follow");
  });

  it("sometimes wanders freely, on any device", () => {
    expect(nextIntent(ctx({ finePointer: false }), () => 0).kind).toBe("wander");
    // The cursor's turn passes (0.9), the wander's comes (0.1).
    const rolls = [0.9, 0.1, 0.5];
    expect(nextIntent(ctx(), () => rolls.shift()!).kind).toBe("wander");
    expect(nextIntent(ctx({ finePointer: false }), () => 0.99).kind).toBe("fly");
  });

  it("never wanders with reduced motion or a modal open", () => {
    expect(nextIntent(ctx({ reducedMotion: true, finePointer: false }), () => 0).kind).toBe("settle");
    expect(nextIntent(ctx({ modalOpen: true, finePointer: false, lastPerch: LOGO_PERCH }), () => 0).kind).toBe("stay");
  });

  it("hovers in the open when no perch is in sight, below the bar", () => {
    const intent = nextIntent(ctx({ perches: [], finePointer: false }), () => 0.6);
    expect(intent.kind).toBe("hover");
    if (intent.kind === "hover") {
      expect(intent.point.y).toBeGreaterThan(VIEWPORT.height * 0.3 - 1);
      expect(intent.point.x).toBeGreaterThan(0);
      expect(intent.point.x).toBeLessThan(VIEWPORT.width);
    }
  });

  it("rests and stays away within the bounds", () => {
    expect(perchRestMs(0)).toBe(PERCH_MIN_MS);
    expect(perchRestMs(0.999)).toBeLessThan(PERCH_MAX_MS);
    expect(awayMs(0)).toBe(AWAY_MIN_MS);
    expect(awayMs(0.999)).toBeLessThan(AWAY_MAX_MS);
  });
});

describe("with news (FA-02)", () => {
  const JOIN = perch("join");

  it("goes to the news perch when it is on this screen, then waits there", () => {
    const withJoin = ctx({ perches: [LOGO, FRAME, JOIN], news: { perch: "join" } });
    expect(nextIntent(withJoin, () => 0)).toEqual({ kind: "fly", perch: JOIN });
    expect(nextIntent({ ...withJoin, lastPerch: "join" }, () => 0).kind).toBe("stay");
  });

  it("goes to the logo when the news perch is not on this screen", () => {
    expect(nextIntent(ctx({ news: { perch: "join" } }), () => 0)).toEqual({ kind: "fly", perch: LOGO });
    expect(nextIntent(ctx({ news: { perch: null }, lastPerch: LOGO_PERCH }), () => 0).kind).toBe("stay");
  });

  it("never wanders nor chases the cursor while she has news", () => {
    for (let i = 0; i < 100; i += 1) {
      const kind = nextIntent(ctx({ news: { perch: null }, lastPerch: LOGO_PERCH }), Math.random).kind;
      expect(kind).toBe("stay");
    }
  });

  it("sits still on the news perch under reduced motion", () => {
    const withJoin = ctx({ perches: [LOGO, JOIN], news: { perch: "join" }, reducedMotion: true });
    expect(nextIntent(withJoin, () => 0)).toEqual({ kind: "settle", perch: JOIN });
  });
});

describe("pickPerch", () => {
  it("never picks the perch she is leaving, unless it is the only one", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(pickPerch([LOGO, FRAME, HEADER], "calendar-frame", Math.random)?.name).not.toBe("calendar-frame");
    }
    expect(pickPerch([FRAME], "calendar-frame", Math.random)).toBe(FRAME);
    expect(pickPerch([], null, Math.random)).toBeNull();
  });

  it("visits the page more than the bar", () => {
    const counts = new Map<string, number>();
    let seed = 1;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 5000; i += 1) {
      const name = pickPerch([LOGO, FRAME], null, random)!.name;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    expect(counts.get(LOGO_PERCH)!).toBeLessThan(counts.get("calendar-frame")!);
    expect(counts.get(LOGO_PERCH)!).toBeGreaterThan(0);
  });
});

describe("perches", () => {
  it("seats her on the top edge, above the content", () => {
    const box = { left: 100, top: 300, width: 400, height: 200 };
    const right = perchPoint({ box, side: "top-right", at: null }, SIZE, VIEWPORT);
    expect(right.y).toBeLessThan(box.top);
    expect(right.x).toBeGreaterThan(box.left + box.width / 2);
    expect(right.x).toBeLessThanOrEqual(box.left + box.width);
    expect(perchPoint({ box, side: "top", at: null }, SIZE, VIEWPORT).x).toBe(300);
    expect(perchPoint({ box, side: "top-left", at: null }, SIZE, VIEWPORT).x).toBeLessThan(300);
  });

  it("seats her along the top edge where the perch asks", () => {
    const box = { left: 100, top: 300, width: 400, height: 200 };
    expect(perchPoint({ box, side: "top", at: 0.8 }, SIZE, VIEWPORT).x).toBe(420);
    expect(perchPoint({ box, side: "top", at: 0 }, SIZE, VIEWPORT).x).toBe(100);
  });

  it("seats her beside the element, outside it, level with it", () => {
    const box = { left: 100, top: 300, width: 200, height: 40 };
    const end = perchPoint({ box, side: "end", at: null }, SIZE, VIEWPORT);
    expect(end.x).toBeGreaterThan(box.left + box.width);
    expect(end.y).toBe(320);
    const start = perchPoint({ box, side: "start", at: 0.25 }, SIZE, VIEWPORT);
    expect(start.x).toBeLessThan(box.left);
    expect(start.y).toBe(310);
  });

  it("never seats her off the screen", () => {
    const point = perchPoint({ box: { left: 0, top: 4, width: 30, height: 20 }, side: "top-left", at: null }, SIZE, VIEWPORT);
    expect(point.x).toBeGreaterThanOrEqual(SIZE / 2);
    expect(point.y).toBeGreaterThanOrEqual(SIZE / 2);
  });

  it("only offers perches she can see, clear of the bar", () => {
    const navBottom = 84;
    expect(isPerchUsable(FRAME, SIZE, VIEWPORT, navBottom)).toBe(true);
    expect(isPerchUsable(LOGO, SIZE, VIEWPORT, navBottom)).toBe(true);
    // Scrolled up under the bar, scrolled below the screen, hidden, off to the side.
    expect(isPerchUsable(perch("a", { box: { left: 100, top: 90, width: 400, height: 200 } }), SIZE, VIEWPORT, navBottom)).toBe(false);
    expect(isPerchUsable(perch("b", { box: { left: 100, top: 790, width: 400, height: 200 } }), SIZE, VIEWPORT, navBottom)).toBe(false);
    expect(isPerchUsable(perch("c", { box: { left: 0, top: 0, width: 0, height: 0 } }), SIZE, VIEWPORT, navBottom)).toBe(false);
    expect(isPerchUsable(perch("d", { box: { left: 1400, top: 300, width: 10, height: 10 } }), SIZE, VIEWPORT, navBottom)).toBe(false);
  });

  it("lets a panel's perch sit under the bar's fade, never under the bar (FA-03)", () => {
    const navBottom = 96;
    const barBottom = 72;
    const box = { left: 900, top: 90, width: 44, height: 44 };
    const inPanel = perch(PANEL_PERCH, { side: "start", inOverlay: true, box });
    // Her seat spans 88–136: inside the fade, clear of the bar. A page perch there is refused; the panel's is not.
    expect(isPerchUsable(inPanel, SIZE, VIEWPORT, navBottom, barBottom)).toBe(true);
    expect(isPerchUsable(perch("page", { side: "start", box }), SIZE, VIEWPORT, navBottom, barBottom)).toBe(false);
    const underBar = perch(PANEL_PERCH, { side: "start", inOverlay: true, box: { ...box, top: 40 } });
    expect(isPerchUsable(underBar, SIZE, VIEWPORT, navBottom, barBottom)).toBe(false);
  });

  it("refuses a seat beside the element that falls off the screen", () => {
    const edge = perch("e", { side: "end", box: { left: 1200, top: 300, width: 100, height: 40 } });
    expect(isPerchUsable(edge, SIZE, VIEWPORT, 84)).toBe(false);
  });

  it("reads the side and position attributes", () => {
    expect(parsePerchSide("top")).toBe("top");
    expect(parsePerchSide("top-left")).toBe("top-left");
    expect(parsePerchSide("start")).toBe("start");
    expect(parsePerchSide("end")).toBe("end");
    expect(parsePerchAt("0.6")).toBe(0.6);
    expect(parsePerchAt(null)).toBeNull();
    expect(parsePerchAt("")).toBeNull();
    expect(parsePerchAt("2")).toBeNull();
    expect(parsePerchAt("x")).toBeNull();
    expect(parsePerchSide(null)).toBe("top-right");
    expect(parsePerchSide("bottom")).toBe("top-right");
  });
});
