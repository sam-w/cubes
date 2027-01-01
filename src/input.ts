/** Pure input rules, kept free of the DOM so they can be unit-tested. */

/** Pointer travel (px) below which a press counts as a click rather than a drag. */
export const DRAG_THRESHOLD_PX = 4;

export const isDrag = (dx: number, dy: number): boolean => Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;

/** Mouse button numbers, as in `PointerEvent.button`. */
export const LEFT_BUTTON = 0;
export const MIDDLE_BUTTON = 1;
export const RIGHT_BUTTON = 2;

/** macOS convention: Ctrl+click is a right-click. */
export const effectiveButton = (button: number, ctrlKey: boolean): number =>
  button === LEFT_BUTTON && ctrlKey ? RIGHT_BUTTON : button;

const KEY_DIRECTIONS: Record<string, readonly [x: number, y: number]> = {
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

/** Actions triggered by a key press or a panel button. */
export type Command =
  | "undo"
  | "redo"
  | "clear"
  | "rotateLeft"
  | "rotateRight"
  | "flipUp"
  | "flipDown"
  | "toggleLinkTool";

export type KeyInput = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey"
>;

/**
 * The letter a key types, so Ctrl+Z means the key labelled Z on any layout. Falls back to
 * the key's position (`code`) when it doesn't type a Latin letter, e.g. on a Cyrillic layout.
 */
const letterOf = ({ key, code }: KeyInput): string =>
  /^[a-z]$/i.test(key) ? key.toLowerCase() : code.replace(/^Key/, "").toLowerCase();

/**
 * Keyboard shortcuts: Cmd/Ctrl+Z undo, Cmd/Ctrl+Shift+Z or Ctrl+Y redo,
 * Left/Right arrows rotate the world about the vertical, Up/Down flip it upside down,
 * T toggles the link tool.
 */
export function shortcutFor(input: KeyInput): Command | null {
  const { code, metaKey, ctrlKey, shiftKey, altKey } = input;
  const mod = metaKey || ctrlKey;
  const letter = letterOf(input);
  if (mod && letter === "z") return shiftKey ? "redo" : "undo";
  if (mod && letter === "y") return "redo";
  if (mod || altKey) return null;
  if (code === "ArrowLeft") return "rotateLeft";
  if (code === "ArrowRight") return "rotateRight";
  if (code === "ArrowUp") return "flipUp";
  if (code === "ArrowDown") return "flipDown";
  if (letter === "t" && !shiftKey) return "toggleLinkTool";
  return null;
}

export const isPanKey = (code: string): boolean => code in KEY_DIRECTIONS;

/** Unit screen-space direction (y down) for the held pan keys, or [0, 0]. */
export function panDirection(heldCodes: Iterable<string>): [x: number, y: number] {
  let x = 0;
  let y = 0;
  for (const code of new Set(heldCodes)) {
    const dir = KEY_DIRECTIONS[code];
    if (!dir) continue;
    x += dir[0];
    y += dir[1];
  }
  const length = Math.hypot(x, y);
  return length === 0 ? [0, 0] : [x / length, y / length];
}

export interface WheelInput {
  deltaX: number;
  deltaY: number;
  ctrlKey: boolean;
  /** Non-standard `WheelEvent.wheelDeltaY`; undefined where the browser lacks it. */
  wheelDeltaY?: number | undefined;
}

export type WheelAction =
  | { kind: "zoom"; factor: number }
  | { kind: "pan"; dx: number; dy: number };

/**
 * Heuristic: trackpads report `wheelDeltaY === -3 * deltaY` in Chrome and Safari,
 * while mouse wheels report multiples of 120. Sideways movement also means a trackpad.
 */
export function isTrackpad({ deltaX, deltaY, wheelDeltaY }: WheelInput): boolean {
  if (deltaX !== 0) return true;
  if (wheelDeltaY === undefined || wheelDeltaY === 0) return false;
  return wheelDeltaY === -3 * deltaY;
}

const PINCH_ZOOM_SPEED = 0.01;
const WHEEL_ZOOM_SPEED = 0.0015;
/**
 * Largest zoom step (as a log of the factor) one pinch event can make: one mouse notch's worth.
 * Ctrl plus a mouse wheel arrives looking like a pinch, and would otherwise zoom ~2.7× a notch.
 * Real pinch events carry small deltas, so they stay under it.
 */
const MAX_PINCH_STEP = 100 * WHEEL_ZOOM_SPEED;

const pinchZoom = (step: number): WheelAction => ({
  kind: "zoom",
  factor: Math.exp(Math.min(MAX_PINCH_STEP, Math.max(-MAX_PINCH_STEP, step))),
});

/** Pinch (ctrl+wheel) and mouse wheel zoom; trackpad two-finger scroll pans. */
export function classifyWheel(input: WheelInput): WheelAction {
  if (input.ctrlKey) return pinchZoom(-input.deltaY * PINCH_ZOOM_SPEED);
  if (isTrackpad(input)) return { kind: "pan", dx: input.deltaX, dy: input.deltaY };
  return { kind: "zoom", factor: Math.exp(-input.deltaY * WHEEL_ZOOM_SPEED) };
}
