import { awayMs, nextIntent, perchRestMs, type FairyIntent } from "@/lib/fairy/fairyBrain";
import {
  FIRST_FLIGHT_DELAY_MS,
  FLIGHT_SPEED_PX_S,
  LAP_MS,
  LAP_RADIUS_PX,
  SHOO_SPEED_PX_S,
  SPRITE_PX_DESKTOP,
  SPRITE_PX_PHONE,
} from "@/lib/fairy/fairyConfig";
import {
  distance,
  easeInOut,
  flightDurationMs,
  followStep,
  followTarget,
  makeWander,
  wanderStep,
  makeFlight,
  nearestExit,
  positionAt,
  randomEntry,
  type Area,
  type Motion,
  type Point,
  type WanderState,
} from "@/lib/fairy/fairyPath";
import {
  PERCH_AT_ATTRIBUTE,
  PERCH_ATTRIBUTE,
  PERCH_SIDE_ATTRIBUTE,
  isPerchUsable,
  parsePerchAt,
  parsePerchSide,
  perchPoint,
  type PerchCandidate,
} from "@/lib/fairy/perches";

/** What she is doing, stamped on her element as `data-mode` (the CSS and the e2e tests read it). */
export type FairyMode = "hidden" | "flying" | "perched" | "hovering" | "following" | "wandering" | "leaving" | "away";

/** The navigation bar's wrapper: perches inside it may sit above `--nav-bottom`. */
export const FAIRY_NAV_SELECTOR = "[data-fairy-nav]";

/** Something modal is on screen: a Panel's overlay or an open dialog. */
const MODAL_SELECTOR = ".dm-panel-overlay, dialog[open]";

/** A shooed fairy dashes off: no flight shorter than this, in ms. */
const SHOO_MIN_MS = 250;

/** How often a decision is retried while the tab is hidden, in ms. */
const HIDDEN_RETRY_MS = 2000;

/** The handle `Fairy.tsx` (and `/dev/fairy`) hold on a running fairy. */
export interface FairyEngine {
  /** Sends her away for a while (a press on her body). */
  shoo(): void;
  /** Lets her choose what to do now. */
  decide(): void;
  /** Sends her to the perch of that name, if it is on the page (development page). */
  flyToPerch(name: string): void;
  /** Makes her follow the cursor for a while (development page). */
  follow(durationMs?: number): void;
  /** Makes her wander freely for a while (development page). */
  wander(durationMs?: number): void;
  /**
   * Tells her she has an announcement (FA-02), and the perch to explain it on when it is on this screen (null: the logo),
   * or that she has none. She reconsiders at once.
   */
  setNews(news: { perch: string | null } | null): void;
  /** Freezes her where she is (her bubble is open, or she is talking), or lets her go again. */
  hold(on: boolean): void;
  /**
   * A lap of honour (FA-03, a remark that announces it): a loop in the air from where she is and back, even while held.
   * Nothing under reduced motion.
   */
  lap(): void;
  /** Brings her back at once after a shoo (development page). */
  comeBack(): void;
  /** Stops everything and removes every listener. */
  destroy(): void;
}

/**
 * Starts the companion fairy (FA-01) on her element. All the deciding is `nextIntent`'s (`src/lib/fairy/fairyBrain.ts`);
 * this only measures the page, animates and listens. She moves with `transform` only, from one `requestAnimationFrame`
 * loop that runs while she flies or follows and stops when she sits. While perched she follows her perch on scroll,
 * resize and DOM changes (throttled to one frame), and takes off when it goes away. A Panel or dialog that opens sends her
 * to the panel's header (FA-03), or the logo; reduced motion (watched live) seats her there without a flight. Nothing she does changes the page.
 *
 * @param {HTMLElement} element - Her `.dm-fairy` element.
 * @param {{ random?: () => number; firstDelayMs?: number }} options - A random source and the delay of her first visit.
 * @returns {FairyEngine}
 */
export function createFairyEngine(
  element: HTMLElement,
  options: { random?: () => number; firstDelayMs?: number } = {},
): FairyEngine {
  const random = options.random ?? Math.random;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const wide = window.matchMedia("(min-width: 48rem)");

  let mode: FairyMode = "hidden";
  let pos: Point = { x: -200, y: -200 };
  let heading = 1;
  let perchElement: Element | null = null;
  let perchName: string | null = null;
  let cursor: Point | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let frame: number | null = null;
  let pendingCheck: number | null = null;
  let modalWasOpen = false;
  let destroyed = false;
  let news: { perch: string | null } | null = null;
  let held = false;

  const size = () => (wide.matches ? SPRITE_PX_DESKTOP : SPRITE_PX_PHONE);
  const viewport = () => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.clientHeight,
  });
  const modalOpen = () => document.querySelector(MODAL_SELECTOR) !== null;

  /** Writes her state on the element: position, mode, heading and perch. */
  function render(): void {
    element.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
    element.dataset.mode = mode;
    element.dataset.heading = String(heading);
    element.dataset.perch = mode === "perched" ? (perchName ?? "") : "";
  }

  /**
   * Changes what she is doing and shows it.
   *
   * @param {FairyMode} next
   */
  function setMode(next: FairyMode): void {
    mode = next;
    render();
  }

  /** Cancels the pending decision and the running animation. */
  function stop(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  /**
   * The bottom of the navigation bar, alone and with its fade; zero on a page without the bar. Page perches must sit
   * below the fade, a Panel's below the bar alone (its overlay covers the fade).
   *
   * @returns {{ bar: number; fade: number }} In px from the top.
   */
  function navEdges(): { bar: number; fade: number } {
    if (!document.querySelector(FAIRY_NAV_SELECTOR)) return { bar: 0, fade: 0 };
    const styles = getComputedStyle(document.documentElement);
    const px = (name: string) => Number.parseFloat(styles.getPropertyValue(name)) || 0;
    const bar = px("--nav-bottom");
    return { bar, fade: bar + px("--nav-fade") };
  }

  /**
   * The bottom of the navigation bar and its fade, below which page perches must sit.
   *
   * @returns {number} In px from the top.
   */
  function navBottom(): number {
    return navEdges().fade;
  }

  /**
   * Whether she can sit on a measured perch now.
   *
   * @param {PerchCandidate} candidate
   * @returns {boolean}
   */
  function usable(candidate: PerchCandidate): boolean {
    const edges = navEdges();
    return isPerchUsable(candidate, size(), viewport(), edges.fade, edges.bar);
  }

  /**
   * Measures one perch.
   *
   * @param {Element} perch
   * @returns {PerchCandidate}
   */
  function measure(perch: Element): PerchCandidate {
    const rect = perch.getBoundingClientRect();
    return {
      name: perch.getAttribute(PERCH_ATTRIBUTE) ?? "",
      side: parsePerchSide(perch.getAttribute(PERCH_SIDE_ATTRIBUTE)),
      at: parsePerchAt(perch.getAttribute(PERCH_AT_ATTRIBUTE)),
      box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      inNav: perch.closest(FAIRY_NAV_SELECTOR) !== null,
      inOverlay: perch.closest(".dm-panel-overlay") !== null,
    };
  }

  /**
   * Where she sits on a perch now, or null when it can no longer hold her (gone, hidden or scrolled away).
   *
   * @param {Element} perch
   * @returns {Point | null}
   */
  function seatOn(perch: Element): Point | null {
    if (!perch.isConnected) return null;
    const candidate = measure(perch);
    if (!usable(candidate)) return null;
    return perchPoint(candidate, size(), viewport());
  }

  /**
   * Every perch on the page she can sit on right now, with its element.
   *
   * @returns {{ candidate: PerchCandidate; perch: Element }[]}
   */
  function usablePerches(): { candidate: PerchCandidate; perch: Element }[] {
    return [...document.querySelectorAll(`[${PERCH_ATTRIBUTE}]`)]
      .map((perch) => ({ perch, candidate: measure(perch) }))
      .filter(({ candidate }) => usable(candidate));
  }

  /**
   * Flies along a curve to a target that may move on the way (a perch that scrolls): the curve is drawn to where the
   * target was at take-off and bent, as she goes, by how far it has moved since, so she still lands on it.
   *
   * @param {() => Point} target - Where she is going, read every frame.
   * @param {FairyMode} flightMode - `flying` or `leaving`.
   * @param {number} speedPxS
   * @param {boolean} dash - A shoo: shorter than an ordinary flight allows.
   * @param {() => void} onArrive
   */
  function flyTo(target: () => Point, flightMode: FairyMode, speedPxS: number, dash: boolean, onArrive: () => void): void {
    stop();
    const start = { ...pos };
    const aim = target();
    const path = makeFlight(start, aim, random);
    const duration = dash
      ? Math.max(SHOO_MIN_MS, (distance(start, aim) / speedPxS) * 1000)
      : flightDurationMs(start, aim, speedPxS);
    let startedAt: number | null = null;
    setMode(flightMode);

    const step = (now: number) => {
      if (startedAt === null) startedAt = now;
      const progress = Math.min(1, (now - startedAt) / duration);
      const at = positionAt(path, progress);
      const moved = target();
      const pull = easeInOut(progress);
      pos = { x: at.point.x + (moved.x - aim.x) * pull, y: at.point.y + (moved.y - aim.y) * pull };
      if (at.heading !== 0) heading = at.heading;
      render();
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      } else {
        frame = null;
        onArrive();
      }
    };
    frame = requestAnimationFrame(step);
  }

  /**
   * Flies to a perch and rests there for a while.
   *
   * @param {Element} perch
   */
  function goToPerch(perch: Element): void {
    perchElement = perch;
    perchName = perch.getAttribute(PERCH_ATTRIBUTE);
    let lastSeat = seatOn(perch) ?? pos;
    flyTo(
      () => {
        lastSeat = seatOn(perch) ?? lastSeat;
        return lastSeat;
      },
      "flying",
      FLIGHT_SPEED_PX_S,
      false,
      () => {
        if (!seatOn(perch)) {
          decide();
          return;
        }
        setMode("perched");
        timer = setTimeout(decide, perchRestMs(random()));
      },
    );
  }

  /**
   * Sits on a perch at once, without flying (reduced motion). She stays until something changes.
   *
   * @param {Element} perch
   */
  function settleOn(perch: Element): void {
    stop();
    perchElement = perch;
    perchName = perch.getAttribute(PERCH_ATTRIBUTE);
    pos = seatOn(perch) ?? pos;
    heading = 1;
    setMode("perched");
  }

  /**
   * Follows the cursor for a while, then decides again.
   *
   * @param {number} durationMs
   */
  function startFollowing(durationMs: number): void {
    stop();
    perchElement = null;
    perchName = null;
    let motion: Motion = { pos: { ...pos }, vel: { x: 0, y: 0 } };
    let last: number | null = null;
    setMode("following");

    const step = (now: number) => {
      const dt = last === null ? 0 : (now - last) / 1000;
      last = now;
      if (cursor) {
        const vp = viewport();
        const half = size() / 2;
        const aim = followTarget(cursor, motion.pos);
        const held = {
          x: Math.min(vp.width - half, Math.max(half, aim.x)),
          y: Math.min(vp.height - half, Math.max(half, aim.y)),
        };
        motion = followStep(motion, held, dt);
      }
      pos = motion.pos;
      if (Math.abs(motion.vel.x) > 30) heading = Math.sign(motion.vel.x);
      render();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    timer = setTimeout(decide, durationMs);
  }

  /**
   * The part of the screen she may wander in: inside the edges by her size, and below the bar and its fade.
   *
   * @returns {Area}
   */
  function freeArea(): Area {
    const vp = viewport();
    const margin = size();
    const top = Math.min(vp.height - margin, navBottom() + margin);
    return { left: margin, top, right: Math.max(margin, vp.width - margin), bottom: Math.max(top, vp.height - margin) };
  }

  /**
   * Wanders freely for a while, then decides again: she flies forward and turns, by heading (`wanderStep`), so the flight
   * draws arcs and S-bends instead of going to and fro. She sets off the way she was facing, roughly.
   *
   * @param {number} durationMs
   */
  function startWandering(durationMs: number): void {
    stop();
    perchElement = null;
    perchName = null;
    const wander = makeWander(random);
    // From a perch she first rises into the free area; her first heading leans the way she faces, up or down at random.
    let state: WanderState = {
      pos: { ...pos },
      angle: (heading < 0 ? Math.PI : 0) + (random() - 0.5) * Math.PI,
      seconds: 0,
    };
    let last: number | null = null;
    setMode("wandering");

    const step = (now: number) => {
      const dt = last === null ? 0 : (now - last) / 1000;
      last = now;
      state = wanderStep(wander, state, dt, freeArea());
      pos = state.pos;
      const facing = Math.cos(state.angle);
      if (Math.abs(facing) > 0.2) heading = Math.sign(facing);
      render();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    timer = setTimeout(decide, durationMs);
  }

  /**
   * Carries out a decision.
   *
   * @param {FairyIntent} intent
   * @param {{ candidate: PerchCandidate; perch: Element }[]} perches - The perches the decision was made from.
   */
  function apply(intent: FairyIntent, perches: { candidate: PerchCandidate; perch: Element }[]): void {
    const elementOf = (candidate: PerchCandidate) => perches.find((entry) => entry.candidate === candidate)?.perch ?? null;

    switch (intent.kind) {
      case "fly": {
        const perch = elementOf(intent.perch);
        if (perch) goToPerch(perch);
        return;
      }
      case "settle": {
        const perch = elementOf(intent.perch);
        if (perch) settleOn(perch);
        return;
      }
      case "stay":
        timer = setTimeout(decide, intent.durationMs);
        return;
      case "follow":
        startFollowing(intent.durationMs);
        return;
      case "wander":
        startWandering(intent.durationMs);
        return;
      case "hover":
        perchElement = null;
        perchName = null;
        flyTo(() => intent.point, "flying", FLIGHT_SPEED_PX_S, false, () => {
          setMode("hovering");
          timer = setTimeout(decide, intent.durationMs);
        });
        return;
      case "hide":
        perchElement = null;
        perchName = null;
        setMode("hidden");
        return;
    }
  }

  /** Lets her choose what to do now; with the tab hidden she waits until it shows again. */
  function decide(): void {
    if (destroyed || held) return;
    stop();
    if (document.visibilityState !== "visible") {
      timer = setTimeout(decide, HIDDEN_RETRY_MS);
      return;
    }
    modalWasOpen = modalOpen();
    const perches = usablePerches();
    const intent = nextIntent(
      {
        perches: perches.map((entry) => entry.candidate),
        lastPerch: perchName,
        finePointer: fine.matches,
        cursor,
        reducedMotion: reduced.matches,
        modalOpen: modalWasOpen,
        viewport: viewport(),
        news,
      },
      random,
    );
    apply(intent, perches);
  }

  /** Comes onto the screen: from outside a random edge, or (reduced motion) straight onto her perch. */
  function enter(): void {
    if (destroyed) return;
    stop();
    perchElement = null;
    perchName = null;
    if (!reduced.matches) {
      const vp = viewport();
      pos = randomEntry(vp, size(), random);
      heading = pos.x < vp.width / 2 ? 1 : -1;
      render();
    }
    decide();
  }

  /** Sends her away (a press on her): a dash for the nearest edge, or a fade with reduced motion, and back later. */
  function shoo(): void {
    if (mode === "leaving" || mode === "away" || mode === "hidden") return;
    stop();
    perchElement = null;
    perchName = null;
    const comeBackLater = () => {
      setMode("away");
      timer = setTimeout(enter, awayMs(random()));
    };
    if (reduced.matches) {
      comeBackLater();
      return;
    }
    const exit = nearestExit(pos, viewport(), size());
    flyTo(() => exit, "leaving", SHOO_SPEED_PX_S, true, comeBackLater);
  }

  /** Keeps a perched fairy on her perch as the page scrolls, resizes or changes; she takes off when it goes. */
  function checkPerch(): void {
    pendingCheck = null;
    if (destroyed || mode === "away" || mode === "hidden" || mode === "leaving") return;

    const open = modalOpen();
    if (open !== modalWasOpen) {
      modalWasOpen = open;
      if (open) {
        decide();
        return;
      }
    }

    if (mode !== "perched" || !perchElement) return;
    const seat = seatOn(perchElement);
    if (!seat) {
      decide();
      return;
    }
    if (seat.x !== pos.x || seat.y !== pos.y) {
      pos = seat;
      render();
    }
  }

  /** Schedules `checkPerch` for the next frame, at most once. */
  function scheduleCheck(): void {
    if (pendingCheck === null) pendingCheck = requestAnimationFrame(checkPerch);
  }

  /**
   * Remembers where a mouse is, so she can follow it.
   *
   * @param {PointerEvent} event
   */
  function onPointerMove(event: PointerEvent): void {
    if (event.pointerType !== "touch") cursor = { x: event.clientX, y: event.clientY };
  }

  /** Size follows the width (48 px from `md`, 32 px below); a change of size reseats her. */
  function onWidthChange(): void {
    element.toggleAttribute("data-small", !wide.matches);
    scheduleCheck();
  }

  /** Reduced motion was switched on or off: she reconsiders at once. */
  function onMotionChange(): void {
    if (mode === "away" || mode === "hidden") return;
    decide();
  }

  const observer = new MutationObserver(scheduleCheck);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "class"] });
  window.addEventListener("scroll", scheduleCheck, { passive: true, capture: true });
  window.addEventListener("resize", scheduleCheck, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  wide.addEventListener("change", onWidthChange);
  reduced.addEventListener("change", onMotionChange);

  element.toggleAttribute("data-small", !wide.matches);
  render();
  timer = setTimeout(enter, options.firstDelayMs ?? FIRST_FLIGHT_DELAY_MS);

  return {
    shoo,
    decide: () => decide(),
    flyToPerch(name) {
      const perch = document.querySelector(`[${PERCH_ATTRIBUTE}="${CSS.escape(name)}"]`);
      if (perch) goToPerch(perch);
    },
    follow(durationMs = 8000) {
      startFollowing(durationMs);
    },
    wander(durationMs = 12000) {
      startWandering(durationMs);
    },
    setNews(next) {
      const same = next === null ? news === null : news !== null && news.perch === next.perch;
      news = next;
      if (same || mode === "away" || mode === "hidden" || mode === "leaving") return;
      decide();
    },
    hold(on) {
      held = on;
      if (on) {
        stop();
        // Caught mid-air, she hovers in place while she talks.
        if (mode === "flying" || mode === "following" || mode === "wandering") setMode("hovering");
        return;
      }
      decide();
    },
    lap() {
      if (reduced.matches || mode === "away" || mode === "hidden" || mode === "leaving") return;
      if (frame !== null) cancelAnimationFrame(frame);
      const start = pos;
      const before = mode;
      const vp = viewport();
      // Up and over when there is room above her, otherwise down and under (on the logo, the bar is above her).
      const up = start.y - 2 * LAP_RADIUS_PX - size() / 2 > navBottom();
      const turn = heading;
      const began = performance.now();
      setMode("flying");
      const step = (now: number) => {
        const t = Math.min(1, (now - began) / LAP_MS);
        const angle = 2 * Math.PI * easeInOut(t);
        const x = start.x + turn * LAP_RADIUS_PX * Math.sin(angle);
        const y = start.y + (up ? -1 : 1) * LAP_RADIUS_PX * (1 - Math.cos(angle));
        heading = Math.cos(angle) >= 0 ? turn : -turn;
        pos = { x: Math.min(vp.width, Math.max(0, x)), y: Math.min(vp.height, Math.max(0, y)) };
        if (t < 1) {
          render();
          frame = requestAnimationFrame(step);
          return;
        }
        frame = null;
        pos = start;
        heading = turn;
        setMode(before === "flying" || before === "following" || before === "wandering" ? "hovering" : before);
      };
      frame = requestAnimationFrame(step);
    },
    comeBack: enter,
    destroy() {
      destroyed = true;
      stop();
      if (pendingCheck !== null) cancelAnimationFrame(pendingCheck);
      observer.disconnect();
      window.removeEventListener("scroll", scheduleCheck, { capture: true });
      window.removeEventListener("resize", scheduleCheck);
      window.removeEventListener("pointermove", onPointerMove);
      wide.removeEventListener("change", onWidthChange);
      reduced.removeEventListener("change", onMotionChange);
    },
  };
}
