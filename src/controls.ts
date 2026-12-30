import type { IsoCamera } from "./iso-camera";
import type { Button } from "./picking";
import {
  type Command,
  classifyWheel,
  effectiveButton,
  isDrag,
  isPanKey,
  isRemoveModifier,
  panDirection,
  shortcutFor,
} from "./input";

/** Screen pixels per second for keyboard panning: same feel at every zoom level. */
const KEY_PAN_SPEED = 700;
const MOUSE_BUTTON: Record<number, Button | undefined> = { 0: "left", 2: "right" };
const PAN_BUTTONS = new Set([1, 2]);

/**
 * What the controls drive. Implemented by the game.
 * The hover preview is only refreshed on non-pan/zoom gestures (pointer moves, clicks,
 * Ctrl), so it stays put while the camera moves.
 */
export interface ControlTarget {
  /** Records where the pointer is without refreshing the hover preview. */
  pointerAt(px: number, py: number): void;
  refreshHover(): void;
  leave(): void;
  click(button: Button): void;
  setRemoveMode(on: boolean): void;
  setPanning(on: boolean): void;
  cameraMoved(): void;
  command(command: Command): void;
}

interface Press {
  /** Button as the game sees it (Ctrl+left becomes right). */
  button: number;
  /** The pointer that pressed, so only its release or cancel ends the press. */
  pointerId: number;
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
  #removeHeld = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: IsoCamera,
    private readonly target: ControlTarget,
  ) {
    canvas.addEventListener("pointerdown", (e) => this.#onPointerDown(e));
    canvas.addEventListener("pointermove", (e) => this.#onPointerMove(e));
    canvas.addEventListener("pointerup", (e) => this.#onPointerUp(e));
    canvas.addEventListener("pointercancel", (e) => this.#onPointerCancel(e));
    canvas.addEventListener("lostpointercapture", (e) => this.#onPointerCancel(e));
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
    const button = effectiveButton(e.button, e.ctrlKey);
    this.#press = {
      button,
      pointerId: e.pointerId,
      startX: x,
      startY: y,
      lastX: x,
      lastY: y,
      dragging: false,
    };
    this.canvas.setPointerCapture(e.pointerId);
    this.target.pointerAt(x, y);
    if (button === 2) this.target.setRemoveMode(true);
    else this.target.refreshHover();
  }

  #onPointerMove(e: PointerEvent): void {
    this.#pointer = this.#local(e);
    this.target.pointerAt(this.#pointer.x, this.#pointer.y);
    const press = this.#press;
    if (press) this.#updateDrag(press);
    if (!this.#isPanning()) this.target.refreshHover();
  }

  #isPanning(): boolean {
    return !!this.#press?.dragging && PAN_BUTTONS.has(this.#press.button);
  }

  #updateDrag(press: Press): void {
    const { x, y } = this.#pointer;
    if (!press.dragging && isDrag(x - press.startX, y - press.startY)) {
      press.dragging = true;
      if (PAN_BUTTONS.has(press.button)) this.#startPan();
    }
    if (press.dragging && PAN_BUTTONS.has(press.button)) {
      this.camera.dragPan(this.camera.toNdc(press.lastX, press.lastY), this.camera.toNdc(x, y));
      this.target.cameraMoved();
    }
    press.lastX = x;
    press.lastY = y;
  }

  /** Drops the right-button removal preview, then freezes the hover until the pan ends. */
  #startPan(): void {
    this.target.setRemoveMode(this.#removeHeld);
    this.target.setPanning(true);
  }

  /**
   * Ends the press. Pressing a second button mid-press fires no pointerdown, and the release
   * comes as one pointerup for whichever button is let go last, so its `button` isn't checked.
   */
  #onPointerUp(e: PointerEvent): void {
    const press = this.#press;
    if (press?.pointerId !== e.pointerId) return;
    this.#press = null;
    this.canvas.releasePointerCapture(e.pointerId);
    this.target.setPanning(false);
    const button = MOUSE_BUTTON[press.button];
    if (!press.dragging && button) this.target.click(button);
    if (!press.dragging) this.target.setRemoveMode(this.#removeHeld);
  }

  /** The browser took the pointer away mid-press: end the press without clicking. */
  #onPointerCancel(e: PointerEvent): void {
    if (this.#press?.pointerId !== e.pointerId) return;
    this.#press = null;
    this.target.setPanning(false);
    this.target.setRemoveMode(this.#removeHeld);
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
    if (isRemoveModifier(e.key)) this.#setRemoveHeld(down);
    // macOS sends no keyup for keys let go while Cmd is held, so forget them all when Cmd is.
    if (!down && e.key === "Meta") this.#held.clear();
    if (down && this.#runShortcut(e)) return;
    if (!isPanKey(e.code)) return;
    // Always honour a release, even with a modifier down, or the key stays held for good.
    if (!down) this.#held.delete(e.code);
    if (!down || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    this.#held.add(e.code);
  }

  /** Returns true if the key press was a shortcut. Holding an arrow doesn't keep spinning. */
  #runShortcut(e: KeyboardEvent): boolean {
    const command = shortcutFor(e);
    if (!command) return false;
    e.preventDefault();
    const isRotation = command === "rotateLeft" || command === "rotateRight";
    if (!(isRotation && e.repeat)) this.target.command(command);
    return true;
  }

  #setRemoveHeld(down: boolean): void {
    this.#removeHeld = down;
    if (!this.#press) this.target.setRemoveMode(down);
  }

  #reset(): void {
    this.#held.clear();
    this.#setRemoveHeld(false);
  }
}

const pick = ({ deltaX, deltaY, ctrlKey }: WheelEvent) => ({ deltaX, deltaY, ctrlKey });
const xy = ({ x, y }: { x: number; y: number }): [number, number] => [x, y];
