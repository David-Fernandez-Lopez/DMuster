"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { readAnnouncement } from "@/app/(app)/fairy-actions";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { isOnRoute, type AnnouncementView } from "@/lib/fairy/announcements";
import {
  pickQuip,
  quipAction,
  quipDurationMs,
  quipKey,
  QUIP_EVENT_NAME,
  QUIP_EVENTS,
  QUIP_LINE_COUNTS,
  type QuipAction,
  type QuipDetail,
  type QuipEvent,
} from "@/lib/fairy/quips";

import FairyBubble from "./FairyBubble";
import FairyQuip from "./FairyQuip";
import FairySprite from "./FairySprite";
import { createFairyEngine, type FairyEngine } from "./fairyEngine";

/** Where «Ahora no» is remembered: for this browser session only, so the announcement comes back in the next one. */
const SNOOZE_KEY = "dmuster.fairy.snoozed";

/** Who to tell when something is put off (the store `useSyncExternalStore` reads). */
const snoozeListeners = new Set<() => void>();

/**
 * Subscribes to «Ahora no» changes.
 *
 * @param {() => void} listener
 * @returns {() => void} Unsubscribe.
 */
function subscribeSnoozed(listener: () => void): () => void {
  snoozeListeners.add(listener);
  return () => snoozeListeners.delete(listener);
}

/**
 * The raw list of what was put off in this session (a string, so the snapshot is stable between reads).
 *
 * @returns {string} JSON, or empty when there is none or storage is unavailable.
 */
function getSnoozedSnapshot(): string {
  try {
    return window.sessionStorage.getItem(SNOOZE_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Nothing is put off on the server.
 *
 * @returns {string}
 */
function getServerSnoozedSnapshot(): string {
  return "";
}

/**
 * Parses the stored list.
 *
 * @param {string} raw
 * @returns {string[]} The keys put off.
 */
function parseSnoozed(raw: string): string[] {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Puts an announcement off until the next session. Best effort: without storage the component's own memory covers it
 * until the page reloads.
 *
 * @param {string} key
 */
function snooze(key: string): void {
  try {
    const keys = new Set([...parseSnoozed(getSnoozedSnapshot()), key]);
    window.sessionStorage.setItem(SNOOZE_KEY, JSON.stringify([...keys]));
  } catch {
    // Storage unavailable.
  }
  snoozeListeners.forEach((listener) => listener());
}

/**
 * The companion fairy, Nat (FA-01, FA-02): a little pixel-art light that lives on the authenticated screens. She flies from
 * perch to perch (elements marked `data-fairy-perch`), wanders, sometimes follows a mouse, and a press sends her away for a
 * few minutes; all of that is `createFairyEngine`'s. Mounted once by the `(app)` layout when `User.fairyEnabled` is on.
 *
 * With an announcement to give (`announcements`, pending for this person, in order) she shows a «!», goes to its perch when
 * its screen is open (the logo otherwise) and waits. Her body is then a real button («Nat tiene una novedad», reachable
 * with Tab because she keeps still) that opens her bubble (`FairyBubble`) instead of shooing her. «Entendido» and «Ver»
 * mark it read (optimistically: on failure it comes back with an error toast); «Ahora no» puts it off until the next
 * session. Without news she is purely decorative: `aria-hidden`, never focusable.
 *
 * She also comments on what people do (FA-03): an action announced with `natSays` (`src/lib/fairy/quips.ts`) gets one of
 * its lines in a small `FairyQuip` beside her, while she keeps still; the remark is `aria-hidden` flavour. A line that
 * says she does something comes with it (`quipAction`): a lap of honour (`engine.lap`), a brighter shine or a bow of the
 * head (`data-act`, globals.css).
 *
 * @param {{ announcements?: AnnouncementView[]; onEngine?: (engine: FairyEngine | null) => void; firstDelayMs?: number }} props
 *   `announcements` from the server; `onEngine` hands the running engine to a caller that drives her (the development page);
 *   `firstDelayMs` overrides the delay of her first visit.
 * @returns {JSX.Element}
 */
export default function Fairy({
  announcements = [],
  onEngine,
  firstDelayMs,
}: {
  announcements?: AnnouncementView[];
  onEngine?: (engine: FairyEngine | null) => void;
  firstDelayMs?: number;
}) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const toast = useToast();
  const elementRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const engineRef = useRef<FairyEngine | null>(null);
  const onEngineRef = useRef(onEngine);
  const perchAfterNavigation = useRef<string | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  const [quip, setQuip] = useState<{ id: string; text: string; leaving: boolean; act: QuipAction | null } | null>(null);
  const quipTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastQuip = useRef<Partial<Record<QuipEvent, number>>>({});

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const snoozedRaw = useSyncExternalStore(subscribeSnoozed, getSnoozedSnapshot, getServerSnoozedSnapshot);
  const snoozed = useMemo(() => new Set(parseSnoozed(snoozedRaw)), [snoozedRaw]);
  const current =
    announcements.find((announcement) => !hidden.has(announcement.key) && !snoozed.has(announcement.key)) ?? null;
  const newsPerch = current && isOnRoute(pathname, current.route) ? (current.perch ?? null) : null;

  useEffect(() => {
    onEngineRef.current = onEngine;
  }, [onEngine]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    // Her news reaches her from the effect below, which runs after this one.
    const engine = createFairyEngine(element, { firstDelayMs });
    engineRef.current = engine;
    onEngineRef.current?.(engine);
    return () => {
      engine.destroy();
      engineRef.current = null;
      onEngineRef.current?.(null);
    };
  }, [firstDelayMs]);

  const hasNews = current !== null;
  useEffect(() => {
    engineRef.current?.setNews(hasNews ? { perch: newsPerch } : null);
  }, [hasNews, newsPerch, current?.key]);

  // After «Ver», on the new screen she flies to the perch she was talking about.
  useEffect(() => {
    const perch = perchAfterNavigation.current;
    if (!perch) return;
    perchAfterNavigation.current = null;
    const timer = setTimeout(() => engineRef.current?.flyToPerch(perch), 400);
    return () => clearTimeout(timer);
  }, [pathname]);

  const anchor = useCallback(() => elementRef.current?.getBoundingClientRect() ?? null, []);

  /**
   * Takes the current remark away at once.
   *
   * @param {boolean} release - Lets her move again (false when the news bubble takes over and keeps her still).
   */
  const endQuip = useCallback((release: boolean) => {
    quipTimers.current.forEach(clearTimeout);
    quipTimers.current = [];
    setQuip(null);
    if (release) engineRef.current?.hold(false);
  }, []);

  // Her remarks (FA-03): an action announced with `natSays` gets one of its lines, never the last one said, while she
  // keeps still beside it. Not while her news bubble is open, nor when she is away or not yet on the screen.
  useEffect(() => {
    const onQuip = (event: Event) => {
      const detail = (event as CustomEvent<QuipDetail>).detail;
      if (!detail || !QUIP_EVENTS.includes(detail.event)) return;
      const mode = elementRef.current?.dataset.mode;
      if (openRef.current || mode === "away" || mode === "hidden") return;
      const index = pickQuip(QUIP_LINE_COUNTS[detail.event], lastQuip.current[detail.event] ?? null, Math.random());
      lastQuip.current[detail.event] = index;
      const text = t(quipKey(detail.event, index), { ...detail.params });
      const duration = quipDurationMs(text);

      const act = quipAction(detail.event, index);

      quipTimers.current.forEach(clearTimeout);
      engineRef.current?.hold(true);
      // A line that says she does something comes with it: the lap is flown by the engine, the rest is CSS (`data-act`).
      if (act === "lap") engineRef.current?.lap();
      setQuip({ id: `${detail.event}-${Date.now()}`, text, leaving: false, act });
      quipTimers.current = [
        setTimeout(() => setQuip((current) => (current ? { ...current, leaving: true } : current)), duration),
        setTimeout(() => endQuip(true), duration + 200),
      ];
    };
    window.addEventListener(QUIP_EVENT_NAME, onQuip);
    return () => {
      window.removeEventListener(QUIP_EVENT_NAME, onQuip);
      quipTimers.current.forEach(clearTimeout);
      quipTimers.current = [];
    };
  }, [t, endQuip]);

  /**
   * Closes the bubble and lets her go; focus goes back to her when she still has news.
   */
  const close = useCallback(() => {
    setOpen(false);
    engineRef.current?.hold(false);
    requestAnimationFrame(() => buttonRef.current?.focus());
  }, []);

  /**
   * Marks an announcement read: it goes at once, and comes back with an error toast if the server could not save it.
   *
   * @param {string} key
   */
  const markRead = useCallback(
    (key: string) => {
      setHidden((previous) => new Set([...previous, key]));
      const restore = (error: string) => {
        setHidden((previous) => {
          const next = new Set(previous);
          next.delete(key);
          return next;
        });
        toast.show({ message: t(error), tone: "error" });
      };
      readAnnouncement(key)
        .then((result) => {
          if (result.error) restore(result.error);
        })
        .catch(() => restore("fairy.errors.seen"));
    },
    [t, toast],
  );

  return (
    <>
      <div
        ref={elementRef}
        className="dm-fairy"
        data-fairy=""
        data-mode="hidden"
        data-news={hasNews ? "" : undefined}
        data-act={quip && !quip.leaving && quip.act !== "lap" ? quip.act : undefined}
        aria-hidden={hasNews ? undefined : "true"}
      >
        {hasNews ? (
          <button
            ref={buttonRef}
            type="button"
            className="dm-fairy-body appearance-none border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            aria-label={t("fairy.hasNews")}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => {
              endQuip(false);
              setOpen(true);
              engineRef.current?.hold(true);
            }}
          />
        ) : (
          <span className="dm-fairy-body" onPointerDown={() => engineRef.current?.shoo()} />
        )}
        <FairySprite />
      </div>
      {quip ? <FairyQuip id={quip.id} text={quip.text} leaving={quip.leaving} anchor={anchor} /> : null}
      {open && current ? (
        <FairyBubble
          announcement={current}
          position={announcements.indexOf(current) + 1}
          total={announcements.length}
          anchor={anchor}
          onGotIt={() => {
            markRead(current.key);
            close();
          }}
          onSee={() => {
            markRead(current.key);
            close();
            if (current.perch) {
              if (current.href && isOnRoute(pathname, current.href)) {
                engineRef.current?.flyToPerch(current.perch);
              } else {
                perchAfterNavigation.current = current.perch;
              }
            }
          }}
          onLater={() => {
            snooze(current.key);
            setHidden((previous) => new Set([...previous, current.key]));
            close();
          }}
        />
      ) : null}
    </>
  );
}
