import {
  type Command,
  LEFT_BUTTON,
  MIDDLE_BUTTON,
  RIGHT_BUTTON,
  type KeyInput,
  type WheelInput,
  classifyWheel,
  effectiveButton,
  isDrag,
  isPanKey,
  panDirection,
  shortcutFor,
} from "./input";
import type { Button } from "./picking";

/**
 * The interaction rules: turns input events, as plain data, into effects for the camera and
 * the game. No DOM or Three.js, so every gesture can be unit-tested; `controls.ts` adapts
 * browser events to this.
 *
 * The hover preview shows what a click would do: removal while Ctrl is held (Ctrl+click is
 * a right-click) or the right button is down, building otherwise. It refreshes on pointer
 * gestures but stays put while the camera moves, so it doesn't slide around under a pan.
 */

export interface Point {
  x: number;
  y: number;
}

/** Input events, named and shaped like the browser's. Positions are canvas pixels. */
export type InputEvent =
  | ({ type: "pointerdown"; pointerId: number; button: number; ctrlKey: boolean } & Point)
  | ({ type: "pointermove"; ctrlKey: boolean } & Point)
  | ({ type: "pointerup"; pointerId: number; ctrlKey: boolean } & Point)
  | { type: "pointercancel"; pointerId: number }
  | { type: "pointerleave" }
  | ({ type: "keydown" | "keyup"; repeat: boolean } & KeyInput)
  | { type: "blur" }
  | ({ type: "wheel" } & Point & WheelInput);

export type Effect =
  /** The pointer is at `at`; the preview doesn't change yet. */
  | { kind: "pointer"; at: Point }
  /** Show what a `button` click at the pointer would do. */
  | { kind: "preview"; button: Button }
  /** The pointer left: show nothing. */
  | { kind: "leave" }
  | { kind: "click"; button: Button }
  /** Keep this pointer's events while it's pressed, even off the canvas. */
  | { kind: "capture"; pointerId: number }
  | { kind: "panning"; on: boolean }
  /** Move the view so the ground point under `from` ends up under `to`. */
  | { kind: "dragPan"; from: Point; to: Point }
  | { kind: "panPixels"; dx: number; dy: number }
  | { kind: "zoomAt"; at: Point; factor: number }
  | { kind: "command"; command: Command }
  /** The event was handled: stop the browser's default action. */
  | { kind: "preventDefault" };

interface Press {
  pointerId: number;
  /** Button number as the game sees it: Ctrl+left counts as right. */
  button: number;
  start: Point;
  last: Point;
  dragging: boolean;
}

const BUTTON_NAMES: Record<number, Button | undefined> = {
  [LEFT_BUTTON]: "left",
  [RIGHT_BUTTON]: "right",
};
const PAN_BUTTONS = new Set([MIDDLE_BUTTON, RIGHT_BUTTON]);
/** Commands that run once per key press, however long the key is held. */
const ONCE_PER_PRESS = new Set<Command>(["rotateLeft", "rotateRight", "toggleLinkTool"]);

export class Interaction {
  #press: Press | null = null;
  readonly #held = new Set<string>();
  /** Taken from each event's own `ctrlKey`, so it can't miss a key press or release. */
  #ctrl = false;

  /** Unit screen direction to pan in for the held keys, or [0, 0]. */
  get keyPanDirection(): [x: number, y: number] {
    return panDirection(this.#held);
  }

  handle(event: InputEvent): Effect[] {
    switch (event.type) {
      case "pointerdown":
        return this.#pointerDown(event);
      case "pointermove":
        return this.#pointerMove(event);
      case "pointerup":
        return this.#endPress(event.pointerId, true, event.ctrlKey);
      case "pointercancel":
        return this.#endPress(event.pointerId, false, this.#ctrl);
      case "pointerleave":
        return this.#press ? [] : [{ kind: "leave" }];
      case "keydown":
      case "keyup":
        return this.#key(event, event.type === "keydown");
      case "blur":
        return this.#blur();
      case "wheel":
        return this.#wheel(event);
    }
  }

  /** What a click would do right now: the pressed button's action, else Ctrl's. */
  get #intent(): Button {
    const press = this.#press;
    const pressed = press && !press.dragging ? BUTTON_NAMES[press.button] : undefined;
    return pressed ?? (this.#ctrl ? "right" : "left");
  }

  get #isPanning(): boolean {
    return !!this.#press?.dragging && PAN_BUTTONS.has(this.#press.button);
  }

  #pointerDown(e: Extract<InputEvent, { type: "pointerdown" }>): Effect[] {
    if (this.#press) return [];
    this.#ctrl = e.ctrlKey;
    const at = { x: e.x, y: e.y };
    const button = effectiveButton(e.button, e.ctrlKey);
    this.#press = { pointerId: e.pointerId, button, start: at, last: at, dragging: false };
    return [
      { kind: "capture", pointerId: e.pointerId },
      { kind: "pointer", at },
      { kind: "preview", button: this.#intent },
    ];
  }

  #pointerMove(e: Extract<InputEvent, { type: "pointermove" }>): Effect[] {
    this.#ctrl = e.ctrlKey;
    const at = { x: e.x, y: e.y };
    const effects: Effect[] = [{ kind: "pointer", at }];
    if (this.#press) effects.push(...this.#drag(this.#press, at));
    if (!this.#isPanning) effects.push({ kind: "preview", button: this.#intent });
    return effects;
  }

  #drag(press: Press, at: Point): Effect[] {
    const effects: Effect[] = [];
    const panButton = PAN_BUTTONS.has(press.button);
    if (!press.dragging && isDrag(at.x - press.start.x, at.y - press.start.y)) {
      press.dragging = true;
      // Drop the right-button removal preview, then freeze the preview until the pan ends.
      if (panButton) effects.push({ kind: "preview", button: this.#intent }, panningOn);
    }
    if (press.dragging && panButton) effects.push({ kind: "dragPan", from: press.last, to: at });
    press.last = at;
    return effects;
  }

  /**
   * Ends a press, clicking if it was released without dragging. Pressing a second button
   * mid-press fires no pointerdown, and only one pointerup comes, for whichever button is
   * let go last; so any release from the same pointer ends the press.
   */
  #endPress(pointerId: number, released: boolean, ctrlKey: boolean): Effect[] {
    const press = this.#press;
    if (press?.pointerId !== pointerId) return [];
    const wasPanning = this.#isPanning;
    this.#press = null;
    this.#ctrl = ctrlKey;
    if (wasPanning) return [panningOff];
    const button = BUTTON_NAMES[press.button];
    const click: Effect[] =
      released && !press.dragging && button ? [{ kind: "click", button }] : [];
    return [...click, { kind: "preview", button: this.#intent }];
  }

  #key(e: KeyInput & { repeat: boolean }, down: boolean): Effect[] {
    const ctrlChanged = e.ctrlKey !== this.#ctrl;
    this.#ctrl = e.ctrlKey;
    const effects = down ? this.#shortcut(e) : [];
    if (effects.length === 0) effects.push(...this.#panKey(e, down));
    if (ctrlChanged && !this.#press) effects.push({ kind: "preview", button: this.#intent });
    return effects;
  }

  /** Runs a shortcut. Holding an arrow or T down acts once, not continuously. */
  #shortcut(e: KeyInput & { repeat: boolean }): Effect[] {
    const command = shortcutFor(e);
    if (!command) return [];
    if (ONCE_PER_PRESS.has(command) && e.repeat) return [preventDefault];
    return [preventDefault, { kind: "command", command }];
  }

  #panKey(e: KeyInput, down: boolean): Effect[] {
    // macOS sends no keyup for keys let go while Cmd is held, so forget them all when Cmd is.
    if (!down && e.key === "Meta") this.#held.clear();
    if (!isPanKey(e.code)) return [];
    // Always honour a release, even with a modifier down, or the key stays held for good.
    if (!down) this.#held.delete(e.code);
    if (!down || e.metaKey || e.ctrlKey || e.altKey) return [];
    this.#held.add(e.code);
    return [preventDefault];
  }

  #blur(): Effect[] {
    const wasPanning = this.#isPanning;
    this.#press = null;
    this.#held.clear();
    this.#ctrl = false;
    return [...(wasPanning ? [panningOff] : []), { kind: "preview", button: this.#intent }];
  }

  /** Wheel zooms at the cursor and trackpad scroll pans. Its `ctrlKey` means a pinch, not Ctrl. */
  #wheel(e: Extract<InputEvent, { type: "wheel" }>): Effect[] {
    const action = classifyWheel(e);
    const move: Effect =
      action.kind === "pan"
        ? { kind: "panPixels", dx: action.dx, dy: action.dy }
        : { kind: "zoomAt", at: { x: e.x, y: e.y }, factor: action.factor };
    return [preventDefault, move];
  }
}

const preventDefault: Effect = { kind: "preventDefault" };
const panningOn: Effect = { kind: "panning", on: true };
const panningOff: Effect = { kind: "panning", on: false };
