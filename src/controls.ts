import type { IsoCamera } from "./iso-camera";
import type { Button } from "./picking";
import { classifyWheel, isDrag, isPanKey, panDirection } from "./input";

/** Screen pixels per second for keyboard panning: same feel at every zoom level. */
const KEY_PAN_SPEED = 700;
const MOUSE_BUTTON: Record<number, Button | undefined> = { 0: "left", 2: "right" };
const PAN_BUTTONS = new Set([1, 2]);

/** What the controls drive. Implemented by the game. */
export interface ControlTarget {
  hover(px: number, py: number): void;
  leave(): void;
  click(button: Button): void;
  setRemoveMode(on: boolean): void;
  setPanning(on: boolean): void;
  cameraMoved(): void;
}

interface Press {
  button: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  dragging: boolean;
}

/** Translates pointer, wheel and keyboard events into camera moves and game actions. */
export class Controls {
  readonly #held = new Set<string>();
  #press: Press | null = null;
  #pointer = { x: 0, y: 0 };
  #shift = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: IsoCamera,
    private readonly target: ControlTarget,
  ) {
    canvas.addEventListener("pointerdown", (e) => this.#onPointerDown(e));
    canvas.addEventListener("pointermove", (e) => this.#onPointerMove(e));
    canvas.addEventListener("pointerup", (e) => this.#onPointerUp(e));
    canvas.addEventListener("pointerleave", () => this.#press || target.leave());
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("wheel", (e) => this.#onWheel(e), { passive: false });
    window.addEventListener("keydown", (e) => this.#onKey(e, true));
    window.addEventListener("keyup", (e) => this.#onKey(e, false));
    window.addEventListener("blur", () => this.#reset());
  }

  /** Applies held-key panning. Call once per frame with seconds elapsed. */
  tick(dt: number): void {
    const [x, y] = panDirection(this.#held);
    if (x === 0 && y === 0) return;
    this.camera.panPixels(x * KEY_PAN_SPEED * dt, y * KEY_PAN_SPEED * dt);
    this.target.cameraMoved();
  }

  #local(e: PointerEvent | WheelEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  #onPointerDown(e: PointerEvent): void {
    if (this.#press) return;
    const { x, y } = this.#local(e);
    this.#press = { button: e.button, startX: x, startY: y, lastX: x, lastY: y, dragging: false };
    this.canvas.setPointerCapture(e.pointerId);
    if (e.button === 2) this.target.setRemoveMode(true);
  }

  #onPointerMove(e: PointerEvent): void {
    this.#pointer = this.#local(e);
    const press = this.#press;
    if (press) this.#updateDrag(press);
    this.target.hover(this.#pointer.x, this.#pointer.y);
  }

  #updateDrag(press: Press): void {
    const { x, y } = this.#pointer;
    if (!press.dragging && isDrag(x - press.startX, y - press.startY)) {
      press.dragging = true;
      if (PAN_BUTTONS.has(press.button)) this.target.setPanning(true);
    }
    if (press.dragging && PAN_BUTTONS.has(press.button)) {
      this.camera.dragPan(this.camera.toNdc(press.lastX, press.lastY), this.camera.toNdc(x, y));
      this.target.cameraMoved();
    }
    press.lastX = x;
    press.lastY = y;
  }

  #onPointerUp(e: PointerEvent): void {
    const press = this.#press;
    if (!press || press.button !== e.button) return;
    this.#press = null;
    this.canvas.releasePointerCapture(e.pointerId);
    this.target.setPanning(false);
    this.target.setRemoveMode(this.#shift);
    const button = MOUSE_BUTTON[e.button];
    if (!press.dragging && button) this.target.click(button);
  }

  #onWheel(e: WheelEvent): void {
    e.preventDefault();
    const legacy = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
    const action = classifyWheel({ ...pick(e), wheelDeltaY: legacy });
    if (action.kind === "pan") this.camera.panPixels(action.dx, action.dy);
    else this.camera.zoomAt(this.camera.toNdc(...xy(this.#local(e))), action.factor);
    this.target.cameraMoved();
  }

  #onKey(e: KeyboardEvent, down: boolean): void {
    if (e.key === "Shift") this.#setShift(down);
    if (!isPanKey(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (down) this.#held.add(e.code);
    else this.#held.delete(e.code);
  }

  #setShift(down: boolean): void {
    this.#shift = down;
    if (!this.#press) this.target.setRemoveMode(down);
  }

  #reset(): void {
    this.#held.clear();
    this.#setShift(false);
  }
}

const pick = ({ deltaX, deltaY, ctrlKey }: WheelEvent) => ({ deltaX, deltaY, ctrlKey });
const xy = ({ x, y }: { x: number; y: number }): [number, number] => [x, y];
