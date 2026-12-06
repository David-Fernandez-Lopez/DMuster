/** How a toast looks: a plain notice, or a failure. */
export type ToastTone = "info" | "error";

/** What a caller hands to `show`. */
export interface ToastInput {
  /** What happened, already translated. */
  message: string;
  tone?: ToastTone;
  /** Takes the action back. Without it the toast has no «Deshacer». */
  onUndo?: () => void | Promise<void>;
  /**
   * Runs when the toast ends **without** Undo: it expired, another toast replaced it, it was dismissed or the
   * page was left. A deferred action (deleting a roll) commits here; an immediate one passes nothing.
   */
  onExpire?: () => void | Promise<void>;
  /** The error shown when `onUndo` throws. */
  undoFailedMessage?: string;
  /** How long it stays, in ms (5000 by default). */
  durationMs?: number;
}

/** The part of a toast the screen needs. */
export interface ToastView {
  id: number;
  message: string;
  tone: ToastTone;
  canUndo: boolean;
}

/** Everything a subscriber reads: the one toast, and the ids hidden while a deferred action waits. */
export interface ToastSnapshot {
  toast: ToastView | null;
  hiddenIds: ReadonlySet<string>;
}

/** The timer functions the controller uses, so a test can drive time by hand. */
export interface Clock {
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
  now: () => number;
}

const REAL_CLOCK: Clock = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
};

/** How long a toast stays when the caller does not say. */
export const DEFAULT_TOAST_MS = 5000;

/** The least time left after a pause, so a toast is never gone the instant the pointer leaves it. */
const MIN_RESUME_MS = 1500;

/**
 * The state machine behind the Undo toast (RW-12), free of React so it is tested in node.
 *
 * There is **one** toast at a time: showing another ends the current one first, which runs its `onExpire`
 * (a deferred action commits instead of being lost). Undo runs `onUndo` and never `onExpire`. The timer pauses
 * while the toast is hovered, focused or the tab is hidden (each reason counts on its own). `hiddenIds` are the
 * ids of rows hidden on screen while their deletion waits for the toast to end.
 */
export class ToastController {
  private snapshot: ToastSnapshot = { toast: null, hiddenIds: new Set() };
  private current: (ToastInput & { id: number }) | null = null;
  private listeners = new Set<() => void>();
  private nextId = 1;
  private timer: unknown = null;
  private remaining = 0;
  private startedAt = 0;
  private pauseReasons = new Set<string>();

  constructor(
    private readonly clock: Clock = REAL_CLOCK,
    private readonly defaultMs: number = DEFAULT_TOAST_MS,
  ) {}

  /**
   * Subscribes to changes (the shape `useSyncExternalStore` wants).
   *
   * @param {() => void} listener - Called after every change.
   * @returns {() => void} Unsubscribe.
   */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** The current snapshot; a new object after every change, the same one between changes. */
  getSnapshot = (): ToastSnapshot => this.snapshot;

  /**
   * Shows a toast, ending the one on screen first.
   *
   * @param {ToastInput} input - The toast.
   */
  show(input: ToastInput): void {
    this.finish("expire");
    const toast = { ...input, id: this.nextId++ };
    this.current = toast;
    this.remaining = input.durationMs ?? this.defaultMs;
    this.pauseReasons.clear();
    this.startTimer();
    this.publish();
  }

  /**
   * Takes the current action back. Runs `onUndo`; if that fails, an error toast replaces it.
   *
   * @returns {Promise<void>} Resolves once the undo has run.
   */
  async undo(): Promise<void> {
    const toast = this.current;
    if (!toast?.onUndo) {
      return;
    }
    this.finish("none");
    try {
      await toast.onUndo();
    } catch (error) {
      console.error("[TOAST/UNDO] Failed to undo:", error);
      if (toast.undoFailedMessage) {
        this.show({ message: toast.undoFailedMessage, tone: "error" });
      }
    }
  }

  /** Ends the current toast as if it had expired (a deferred action commits). */
  dismiss(): void {
    this.finish("expire");
  }

  /** Ends the current toast now because the page is being left. Same effect as `dismiss`. */
  flush(): void {
    this.finish("expire");
  }

  /**
   * Pauses the countdown for a reason (`"hover"`, `"focus"`, `"hidden"`); it runs again once every reason is lifted.
   *
   * @param {string} reason - Why it pauses.
   */
  pause(reason: string): void {
    if (!this.current || this.pauseReasons.has(reason)) {
      return;
    }
    if (this.pauseReasons.size === 0) {
      this.clearTimer();
      this.remaining = Math.max(0, this.remaining - (this.clock.now() - this.startedAt));
    }
    this.pauseReasons.add(reason);
  }

  /**
   * Lifts one pause reason; with none left the countdown resumes with at least a short grace.
   *
   * @param {string} reason - The reason to lift.
   */
  resume(reason: string): void {
    if (!this.current || !this.pauseReasons.delete(reason)) {
      return;
    }
    if (this.pauseReasons.size === 0) {
      this.remaining = Math.max(this.remaining, MIN_RESUME_MS);
      this.startTimer();
    }
  }

  /**
   * Hides a row while its deletion waits.
   *
   * @param {string} id - The row's id.
   */
  hide(id: string): void {
    if (this.snapshot.hiddenIds.has(id)) {
      return;
    }
    this.snapshot = { ...this.snapshot, hiddenIds: new Set(this.snapshot.hiddenIds).add(id) };
    this.emit();
  }

  /**
   * Shows a hidden row again (Undo, or the deletion failed).
   *
   * @param {string} id - The row's id.
   */
  unhide(id: string): void {
    if (!this.snapshot.hiddenIds.has(id)) {
      return;
    }
    const next = new Set(this.snapshot.hiddenIds);
    next.delete(id);
    this.snapshot = { ...this.snapshot, hiddenIds: next };
    this.emit();
  }

  /** Starts the countdown for `remaining` ms. */
  private startTimer(): void {
    this.clearTimer();
    this.startedAt = this.clock.now();
    this.timer = this.clock.setTimeout(() => this.finish("expire"), this.remaining);
  }

  /** Stops the countdown. */
  private clearTimer(): void {
    if (this.timer !== null) {
      this.clock.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /**
   * Takes the current toast off the screen and, when it ended by itself, runs its `onExpire`.
   *
   * @param {"expire" | "none"} how - Whether `onExpire` runs.
   */
  private finish(how: "expire" | "none"): void {
    const toast = this.current;
    if (!toast) {
      return;
    }
    this.clearTimer();
    this.current = null;
    this.pauseReasons.clear();
    this.publish();
    if (how === "expire" && toast.onExpire) {
      Promise.resolve()
        .then(() => toast.onExpire?.())
        .catch((error) => console.error("[TOAST/EXPIRE] The deferred action failed:", error));
    }
  }

  /** Builds the snapshot from the current toast and tells the subscribers. */
  private publish(): void {
    const toast = this.current;
    this.snapshot = {
      ...this.snapshot,
      toast: toast
        ? { id: toast.id, message: toast.message, tone: toast.tone ?? "info", canUndo: Boolean(toast.onUndo) }
        : null,
    };
    this.emit();
  }

  /** Tells every subscriber. */
  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }
}
