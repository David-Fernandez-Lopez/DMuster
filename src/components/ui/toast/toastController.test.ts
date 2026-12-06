import { ToastController, type Clock } from "./toastController";

// RW-12 · the Undo toast's state machine: one at a time, Undo never commits, expiry does, pauses hold the timer.

/** A clock whose time only moves when the test says so. */
function fakeClock() {
  let now = 0;
  let nextHandle = 1;
  const timers = new Map<number, { at: number; run: () => void }>();
  const clock: Clock = {
    setTimeout: (run, ms) => {
      const handle = nextHandle++;
      timers.set(handle, { at: now + ms, run });
      return handle;
    },
    clearTimeout: (handle) => {
      timers.delete(handle as number);
    },
    now: () => now,
  };
  /** Moves time forward, firing every timer that comes due. */
  function advance(ms: number) {
    const target = now + ms;
    for (;;) {
      const due = [...timers.entries()].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]);
      now = due[1].at;
      due[1].run();
    }
    now = target;
  }
  return { clock, advance };
}

/** Lets the promise chain `finish` uses to run `onExpire` settle. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe("ToastController", () => {
  it("shows one toast and reports whether it can be undone", () => {
    const { clock } = fakeClock();
    const c = new ToastController(clock);
    c.show({ message: "Saved", onUndo: () => {} });
    expect(c.getSnapshot().toast).toMatchObject({ message: "Saved", tone: "info", canUndo: true });
    c.show({ message: "Plain" });
    expect(c.getSnapshot().toast).toMatchObject({ message: "Plain", canUndo: false });
  });

  it("never stacks: a new toast replaces the current one and the replaced one commits", async () => {
    const { clock } = fakeClock();
    const c = new ToastController(clock);
    const expired = jest.fn();
    c.show({ message: "First", onExpire: expired });
    c.show({ message: "Second" });
    await settle();
    expect(c.getSnapshot().toast?.message).toBe("Second");
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("expires after five seconds and runs onExpire", async () => {
    const { clock, advance } = fakeClock();
    const c = new ToastController(clock);
    const expired = jest.fn();
    c.show({ message: "Gone soon", onExpire: expired });
    advance(4999);
    expect(c.getSnapshot().toast).not.toBeNull();
    advance(1);
    await settle();
    expect(c.getSnapshot().toast).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("undo runs onUndo, removes the toast and never runs onExpire", async () => {
    const { clock, advance } = fakeClock();
    const c = new ToastController(clock);
    const undone = jest.fn();
    const expired = jest.fn();
    c.show({ message: "Done", onUndo: undone, onExpire: expired });
    await c.undo();
    advance(10_000);
    await settle();
    expect(undone).toHaveBeenCalledTimes(1);
    expect(expired).not.toHaveBeenCalled();
    expect(c.getSnapshot().toast).toBeNull();
  });

  it("shows an error toast when undo fails", async () => {
    const { clock } = fakeClock();
    const c = new ToastController(clock);
    jest.spyOn(console, "error").mockImplementation(() => {});
    c.show({ message: "Done", undoFailedMessage: "Could not undo", onUndo: () => Promise.reject(new Error("x")) });
    await c.undo();
    expect(c.getSnapshot().toast).toMatchObject({ message: "Could not undo", tone: "error", canUndo: false });
  });

  it("holds the countdown while paused and resumes with a grace period", async () => {
    const { clock, advance } = fakeClock();
    const c = new ToastController(clock);
    const expired = jest.fn();
    c.show({ message: "Hover me", onExpire: expired });
    advance(4000);
    c.pause("hover");
    advance(60_000);
    await settle();
    expect(c.getSnapshot().toast).not.toBeNull();
    c.resume("hover");
    advance(1400);
    expect(c.getSnapshot().toast).not.toBeNull(); // 1000 ms were left, lifted to the 1500 ms grace
    advance(200);
    await settle();
    expect(c.getSnapshot().toast).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("keeps paused until every reason is lifted", () => {
    const { clock, advance } = fakeClock();
    const c = new ToastController(clock);
    c.show({ message: "Two reasons" });
    c.pause("hover");
    c.pause("focus");
    c.resume("hover");
    advance(60_000);
    expect(c.getSnapshot().toast).not.toBeNull();
    c.resume("focus");
    advance(6000);
    expect(c.getSnapshot().toast).toBeNull();
  });

  it("flush commits the current toast at once", async () => {
    const { clock } = fakeClock();
    const c = new ToastController(clock);
    const expired = jest.fn();
    c.show({ message: "Leaving", onExpire: expired });
    c.flush();
    await settle();
    expect(expired).toHaveBeenCalledTimes(1);
    expect(c.getSnapshot().toast).toBeNull();
  });

  it("tracks hidden ids and changes the snapshot only when something changed", () => {
    const { clock } = fakeClock();
    const c = new ToastController(clock);
    const listener = jest.fn();
    c.subscribe(listener);
    const before = c.getSnapshot();
    c.hide("a");
    expect(c.getSnapshot().hiddenIds.has("a")).toBe(true);
    c.hide("a");
    expect(listener).toHaveBeenCalledTimes(1);
    c.unhide("a");
    expect(c.getSnapshot().hiddenIds.has("a")).toBe(false);
    c.unhide("a");
    expect(listener).toHaveBeenCalledTimes(2);
    expect(c.getSnapshot()).not.toBe(before);
  });

  it("a failing onExpire is logged and does not break the controller", async () => {
    const { clock, advance } = fakeClock();
    const c = new ToastController(clock);
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    c.show({ message: "Boom", onExpire: () => Promise.reject(new Error("nope")) });
    advance(5000);
    await settle();
    expect(log).toHaveBeenCalled();
    c.show({ message: "Still works" });
    expect(c.getSnapshot().toast?.message).toBe("Still works");
  });
});
