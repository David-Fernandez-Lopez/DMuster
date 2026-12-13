/**
 * Nat's remarks (FA-03): what she says when someone finishes an action she cares about. Each event has three or four lines
 * in `fairy.quips.<event>.<n>` (es and en, written following `NAT.md`); she says one at random, never the one she said
 * last for that event. Call sites only announce the event with `natSays`; the fairy, when she is switched on, picks the
 * line and shows it. With her off nobody listens and nothing happens.
 */

/** The actions she comments on. */
export const QUIP_EVENTS = [
  "sessionConfirmed",
  "sessionForced",
  "sessionCancelled",
  "rollCritical",
  "rollFumble",
  "characterCreated",
  "characterRetired",
  "characterFallen",
] as const;

export type QuipEvent = (typeof QUIP_EVENTS)[number];

/**
 * What a line may mention, per event (the table in `NAT.md`): the session events take none.
 */
export interface QuipParams {
  /** Who rolled (their character, or the player without one), or the character that is created or leaves. */
  name?: string;
  /** What was rolled. */
  skill?: string;
  /** The character who arrives when another one leaves. */
  newName?: string;
}

export interface QuipDetail {
  event: QuipEvent;
  params: QuipParams;
}

/** The window event that carries a remark to the fairy. */
export const QUIP_EVENT_NAME = "dm-fairy-quip";

/** How many lines each event has: 3 or 4 (`quips.test.ts` checks both locale files against it). */
export const QUIP_LINE_COUNTS: Readonly<Record<QuipEvent, number>> = {
  sessionConfirmed: 4,
  sessionForced: 3,
  sessionCancelled: 3,
  rollCritical: 4,
  rollFumble: 4,
  characterCreated: 3,
  characterRetired: 3,
  characterFallen: 3,
};

/**
 * What she does while saying a line that says she does something (NAT.md, rule 10): a lap of honour, a brighter shine, a
 * bow of the head for a minute of silence.
 */
export const QUIP_ACTIONS = ["lap", "glow", "bow"] as const;

export type QuipAction = (typeof QUIP_ACTIONS)[number];

/**
 * The lines that come with an action, by event and 0-based line index (the same line in every language). Every line that
 * describes something Nat does must be here, or be rephrased.
 */
export const QUIP_LINE_ACTIONS: Readonly<Partial<Record<QuipEvent, Readonly<Record<number, QuipAction>>>>> = {
  // «¡Ese dado brilla casi tanto como yo!» / «¡Así se tira! Voy a dar una vuelta de honor.»
  rollCritical: { 1: "glow", 3: "lap" },
  // «Un minuto de silencio por {{name}}...»
  characterFallen: { 2: "bow" },
};

/**
 * The action that comes with a line, if any.
 *
 * @param {QuipEvent} event
 * @param {number} index - 0-based.
 * @returns {QuipAction | null}
 */
export function quipAction(event: QuipEvent, index: number): QuipAction | null {
  return QUIP_LINE_ACTIONS[event]?.[index] ?? null;
}

/** The longest a remark may be, in characters (after its parameters are filled in, the test checks the raw text). */
export const QUIP_MAX_CHARS = 140;

const BASE_MS = 3500;
const PER_CHAR_MS = 45;
const MAX_MS = 8000;

/**
 * Picks which line to say: any at random except the one said last, unless there is only one.
 *
 * @param {number} count - How many lines the event has.
 * @param {number | null} last - The index said last for this event, if any.
 * @param {number} random - A number in [0, 1).
 * @returns {number} A 0-based index.
 */
export function pickQuip(count: number, last: number | null, random: number): number {
  if (count <= 1) return 0;
  if (last === null || last < 0 || last >= count) return Math.min(count - 1, Math.floor(random * count));
  // Choose among the others, then skip over the last one.
  const index = Math.min(count - 2, Math.floor(random * (count - 1)));
  return index >= last ? index + 1 : index;
}

/**
 * How long a remark stays up: long enough to read it, never so long it overstays.
 *
 * @param {string} text - The remark as shown.
 * @returns {number} Milliseconds, between 3.5 and 8 s.
 */
export function quipDurationMs(text: string): number {
  return Math.min(MAX_MS, BASE_MS + PER_CHAR_MS * text.length);
}

/**
 * The i18n key of one line.
 *
 * @param {QuipEvent} event
 * @param {number} index - 0-based.
 * @returns {string}
 */
export function quipKey(event: QuipEvent, index: number): string {
  return `fairy.quips.${event}.${index + 1}`;
}

/**
 * Tells Nat that an action has just been done, so she can comment on it. Call it only on success. Safe anywhere on the
 * client: with the fairy switched off nobody listens.
 *
 * @param {QuipEvent} event
 * @param {QuipParams} [params]
 */
export function natSays(event: QuipEvent, params: QuipParams = {}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<QuipDetail>(QUIP_EVENT_NAME, { detail: { event, params } }));
}
