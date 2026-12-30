import { type Effect, type InputEvent, Interaction } from "../../interaction";

const MODIFIERS = new Set(["Control", "Meta", "Shift", "Alt"]);
const BUTTONS = { left: 0, middle: 1, right: 2 } as const;
type MouseButton = keyof typeof BUTTONS;

/** A gesture's interaction and every effect it returned, in order. */
export interface Gesture {
  interaction: Interaction;
  effects: Effect[];
}

/**
 * Drives an `Interaction` like a person at a mouse and keyboard, sending the events a browser
 * would: modifier flags follow the keys held, and a second mouse button pressed or let go
 * mid-press arrives as a pointermove, with one pointerup when the last button is released.
 * Keys are named like Playwright's: "KeyD", "Control", "ArrowLeft".
 */
class GestureScript implements Gesture {
  readonly interaction = new Interaction();
  readonly effects: Effect[] = [];
  readonly #keys = new Set<string>();
  readonly #buttons = new Set<number>();
  #at = { x: 100, y: 100 };

  send(event: InputEvent): this {
    this.effects.push(...this.interaction.handle(event));
    return this;
  }

  keyDown(name: string): this {
    const repeat = this.#keys.has(name);
    this.#keys.add(name);
    return this.send(this.#keyEvent("keydown", name, repeat));
  }

  keyUp(name: string): this {
    this.#keys.delete(name);
    return this.send(this.#keyEvent("keyup", name, false));
  }

  press(button: MouseButton = "left"): this {
    const first = this.#buttons.size === 0;
    this.#buttons.add(BUTTONS[button]);
    if (!first) return this.#move();
    return this.send({
      type: "pointerdown",
      pointerId: 1,
      button: BUTTONS[button],
      ...this.#at,
      ...this.#flags(),
    });
  }

  release(button: MouseButton = "left"): this {
    this.#buttons.delete(BUTTONS[button]);
    if (this.#buttons.size > 0) return this.#move();
    return this.send({ type: "pointerup", pointerId: 1, ...this.#at, ctrlKey: this.#ctrl });
  }

  moveBy(dx: number, dy = 0): this {
    this.#at = { x: this.#at.x + dx, y: this.#at.y + dy };
    return this.#move();
  }

  click(button: MouseButton = "left"): this {
    return this.press(button).release(button);
  }

  /** Presses `button`, moves by (dx, dy) in two steps, and lets go. */
  drag(button: MouseButton, dx: number, dy = 0): this {
    return this.press(button)
      .moveBy(dx / 2, dy / 2)
      .moveBy(dx / 2, dy / 2)
      .release(button);
  }

  /** The browser takes the pointer away mid-press, e.g. for a system gesture. */
  cancel(): this {
    this.#buttons.clear();
    return this.send({ type: "pointercancel", pointerId: 1 });
  }

  blur(): this {
    return this.send({ type: "blur" });
  }

  wheel(deltaY: number, { deltaX = 0, wheelDeltaY = -1.2 * deltaY } = {}): this {
    return this.send({
      type: "wheel",
      ...this.#at,
      deltaX,
      deltaY,
      ctrlKey: this.#ctrl,
      wheelDeltaY,
    });
  }

  get #ctrl(): boolean {
    return this.#keys.has("Control");
  }

  #flags() {
    const has = (key: string) => this.#keys.has(key);
    return {
      ctrlKey: has("Control"),
      metaKey: has("Meta"),
      shiftKey: has("Shift"),
      altKey: has("Alt"),
    };
  }

  #move(): this {
    return this.send({ type: "pointermove", ...this.#at, ctrlKey: this.#ctrl });
  }

  #keyEvent(type: "keydown" | "keyup", name: string, repeat: boolean): InputEvent {
    const modifier = MODIFIERS.has(name);
    const key = modifier ? name : name.replace(/^Key/, "").toLowerCase();
    return { type, key, code: modifier ? `${name}Left` : name, repeat, ...this.#flags() };
  }
}

/** `gesture().keyDown("Control").press("left").release("left")` */
export const gesture = () => new GestureScript();
