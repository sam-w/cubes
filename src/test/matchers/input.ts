import { expect } from "vitest";
import {
  type Command,
  LEFT_BUTTON,
  MIDDLE_BUTTON,
  RIGHT_BUTTON,
  type WheelInput,
  classifyWheel,
  effectiveButton,
  isDrag,
  panDirection,
  shortcutFor,
} from "../../input";
import type { ButtonPress, HeldKeys, KeyPress, Travel } from "../helpers/input";
import { result } from "./shared";

interface InputMatchers<R = unknown> {
  /** The key press runs `command` as a keyboard shortcut. */
  toTrigger(command: Command): R;
  /** The key press isn't a shortcut. */
  toTriggerNothing(): R;
  /** The wheel event zooms in (true) or out. */
  toZoomIn(): R;
  toZoomOut(): R;
  /** The wheel event zooms by the same factor as `other`. */
  toZoomLike(other: WheelInput): R;
  /** The wheel event pans the view by (dx, dy) screen pixels. */
  toPanBy(dx: number, dy: number): R;
  /** Pointer travel this far turns a press into a drag rather than a click. */
  toCountAsDrag(): R;
  /** The game treats this button press as a press of `button`. */
  toBeTreatedAs(button: ButtonPress["button"]): R;
  /** Holding these keys pans towards (x, y), in screen directions (y down). */
  toPanToward(x: number, y: number): R;
  /** Holding these keys doesn't pan. */
  toPanNowhere(): R;
  /** Holding these keys pans at full speed: the direction has length 1. */
  toPanAtFullSpeed(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends InputMatchers<R> {}
}

const NUMBERS = { left: LEFT_BUTTON, middle: MIDDLE_BUTTON, right: RIGHT_BUTTON } as const;
const NAMES = ["left", "middle", "right"] as const;

/** E.g. "Ctrl+Z (code KeyY)". */
const describePress = ({ key, code, ctrlKey, metaKey, shiftKey, altKey }: KeyPress): string => {
  const held = [ctrlKey && "Ctrl", metaKey && "Cmd", shiftKey && "Shift", altKey && "Alt"];
  return [...held.filter(Boolean), key.toUpperCase()].join("+") + ` (code ${code})`;
};

const describeWheel = (input: WheelInput): string => {
  const action = classifyWheel(input);
  return action.kind === "zoom"
    ? `zoom by ${action.factor.toFixed(3)}`
    : `pan by (${action.dx}, ${action.dy})`;
};

const zoomOf = (input: WheelInput): number => {
  const action = classifyWheel(input);
  return action.kind === "zoom" ? action.factor : 1;
};

function outcome(
  isNot: boolean,
  pass: boolean,
  subject: string,
  expectation: string,
  actual: string,
) {
  const not = isNot ? "not " : "";
  return {
    pass,
    message: () => `expected ${subject} ${not}to ${expectation}, but it would ${actual}`,
  };
}

const isUnit = (x: number, y: number) => Math.abs(Math.hypot(x, y) - 1) < 1e-9;

function shortcutResult(isNot: boolean, press: KeyPress, expected: Command | null) {
  const actual = shortcutFor(press);
  return result({
    pass: actual === expected,
    isNot,
    actual,
    expected,
    describe: (c: Command | null) => (c ? `trigger ${c}` : "do nothing"),
    subject: describePress(press),
  });
}

function panResult(
  isNot: boolean,
  { held }: HeldKeys,
  pass: (x: number, y: number) => boolean,
  expectation: string,
) {
  const [x, y] = panDirection(held);
  const subject = held.length ? `holding ${held.join(" + ")}` : "holding no keys";
  return outcome(isNot, pass(x, y), subject, expectation, `pan towards (${x}, ${y})`);
}

expect.extend({
  toTrigger(received: KeyPress, command: Command) {
    return shortcutResult(this.isNot, received, command);
  },
  toTriggerNothing(received: KeyPress) {
    return shortcutResult(this.isNot, received, null);
  },
  toZoomIn(received: WheelInput) {
    return outcome(this.isNot, zoomOf(received) > 1, "wheel", "zoom in", describeWheel(received));
  },
  toZoomOut(received: WheelInput) {
    return outcome(this.isNot, zoomOf(received) < 1, "wheel", "zoom out", describeWheel(received));
  },
  toZoomLike(received: WheelInput, other: WheelInput) {
    const pass = Math.abs(zoomOf(received) - zoomOf(other)) < 1e-9;
    return outcome(this.isNot, pass, "wheel", describeWheel(other), describeWheel(received));
  },
  toPanBy(received: WheelInput, dx: number, dy: number) {
    const pass = this.equals(classifyWheel(received), { kind: "pan", dx, dy });
    return outcome(this.isNot, pass, "wheel", `pan by (${dx}, ${dy})`, describeWheel(received));
  },
  toCountAsDrag({ dx, dy }: Travel) {
    const drag = isDrag(dx, dy);
    const subject = `moving (${dx}, ${dy})px`;
    return outcome(this.isNot, drag, subject, "count as a drag", drag ? "be a drag" : "be a click");
  },
  toBeTreatedAs({ button, ctrlKey }: ButtonPress, expected: ButtonPress["button"]) {
    const actual = NAMES[effectiveButton(NUMBERS[button], ctrlKey)] ?? "nothing";
    const subject = `${ctrlKey ? "Ctrl+" : ""}${button} press`;
    return outcome(
      this.isNot,
      actual === expected,
      subject,
      `act as ${expected}`,
      `act as ${actual}`,
    );
  },
  toPanToward(received: HeldKeys, x: number, y: number) {
    const close = (px: number, py: number) => Math.abs(px - x) < 1e-9 && Math.abs(py - y) < 1e-9;
    return panResult(this.isNot, received, close, `pan towards (${x}, ${y})`);
  },
  toPanNowhere(received: HeldKeys) {
    return panResult(this.isNot, received, (x, y) => x === 0 && y === 0, "pan nowhere");
  },
  toPanAtFullSpeed(received: HeldKeys) {
    return panResult(this.isNot, received, isUnit, "pan at full speed");
  },
});
