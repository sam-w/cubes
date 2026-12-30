import type { KeyInput, WheelInput } from "../../input";
import type { Button } from "../../picking";

// Keys

/** A key press as the browser reports it: `key` is the letter typed, `code` the physical key. */
export type KeyPress = KeyInput;

const NO_MODIFIERS = { metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

/** A press of the key at `code` ("KeyZ", "ArrowLeft") on a US keyboard. */
export const keyPress = (code: string, modifiers: Partial<KeyInput> = {}): KeyPress => ({
  key: code.startsWith("Key") ? code.slice(3).toLowerCase() : code,
  code,
  ...NO_MODIFIERS,
  ...modifiers,
});

/** Physical keys (`KeyboardEvent.code`) of the letters that sit elsewhere than on US QWERTY. */
const MOVED_LETTERS = {
  qwerty: {},
  qwertz: { y: "KeyZ", z: "KeyY" },
  azerty: { a: "KeyQ", q: "KeyA", w: "KeyZ", z: "KeyW" },
};

export type Layout = keyof typeof MOVED_LETTERS;

/** Ctrl plus the key labelled `letter` on a `layout` keyboard. */
export function ctrlKeyOn(layout: Layout, letter: string): KeyPress {
  const moved: Record<string, string | undefined> = MOVED_LETTERS[layout];
  const code = moved[letter] ?? `Key${letter.toUpperCase()}`;
  return { ...NO_MODIFIERS, key: letter, code, ctrlKey: true };
}

/** Pan keys held down at once, by `code`. */
export interface HeldKeys {
  held: string[];
}
export const holding = (...held: string[]): HeldKeys => ({ held });

// Wheel

/** A mouse wheel notch: `deltaY` in pixels, negative scrolls up. */
export const mouseWheel = (deltaY: number): WheelInput => ({
  deltaX: 0,
  deltaY,
  ctrlKey: false,
  wheelDeltaY: -1.2 * deltaY,
});

/** Ctrl held while turning a mouse wheel: arrives looking like a pinch. */
export const ctrlMouseWheel = (deltaY: number): WheelInput => ({
  ...mouseWheel(deltaY),
  ctrlKey: true,
});

export const trackpadScroll = (deltaX: number, deltaY: number): WheelInput => ({
  deltaX,
  deltaY,
  ctrlKey: false,
  wheelDeltaY: -3 * deltaY,
});

/** A trackpad pinch: the browser sends it as a wheel event with `ctrlKey`. Positive closes. */
export const pinch = (deltaY: number): WheelInput => ({ deltaX: 0, deltaY, ctrlKey: true });

// Pointer

/** How far the pointer moved between press and release, in pixels. */
export interface Travel {
  dx: number;
  dy: number;
}
export const travel = (dx: number, dy: number): Travel => ({ dx, dy });

/** A mouse button press, with or without Ctrl. */
export interface ButtonPress {
  button: Button | "middle";
  ctrlKey: boolean;
}
export const pressing = (button: ButtonPress["button"], { ctrl = false } = {}): ButtonPress => ({
  button,
  ctrlKey: ctrl,
});
