import { type Effect, type InputEvent, Interaction, type Point } from "./interaction";
import type { Command } from "./input";
import type { IsoCamera } from "./iso-camera";
import type { Button } from "./picking";

/** Screen pixels per second for keyboard panning: same feel at every zoom level. */
const KEY_PAN_SPEED = 700;

/** What the controls drive. Implemented by the game. */
export interface ControlTarget {
  /** Records where the pointer is without refreshing the hover preview. */
  pointerAt(px: number, py: number): void;
  /** Shows what a `button` click at the pointer would do. */
  preview(button: Button): void;
  leave(): void;
  click(button: Button): void;
  cameraMoved(): void;
  command(command: Command): void;
}

/**
 * Adapts browser events to the interaction rules in `interaction.ts`, and carries out the
 * effects those rules return on the camera, the game and the canvas.
 */
export class Controls {
  readonly #interaction = new Interaction();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: IsoCamera,
    private readonly target: ControlTarget,
  ) {
    const pointer = (e: PointerEvent) => this.#dispatch(e, this.#pointerEvent(e));
    for (const type of ["pointerdown", "pointermove", "pointerup"] as const) {
      canvas.addEventListener(type, pointer);
    }
    canvas.addEventListener("pointercancel", pointer);
    canvas.addEventListener("lostpointercapture", (e) =>
      this.#dispatch(e, { type: "pointercancel", pointerId: e.pointerId }),
    );
    canvas.addEventListener("pointerleave", (e) => this.#dispatch(e, { type: "pointerleave" }));
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("wheel", (e) => this.#dispatch(e, this.#wheelEvent(e)), {
      passive: false,
    });
    const key = (e: KeyboardEvent) => this.#dispatch(e, keyEvent(e));
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", (e) => this.#dispatch(e, { type: "blur" }));
  }

  /** Applies held-key panning. Call once per frame with seconds elapsed. */
  tick(dt: number): void {
    const [x, y] = this.#interaction.keyPanDirection;
    if (x === 0 && y === 0) return;
    this.camera.panPixels(x * KEY_PAN_SPEED * dt, y * KEY_PAN_SPEED * dt);
    this.target.cameraMoved();
  }

  #dispatch(dom: Event, event: InputEvent): void {
    for (const effect of this.#interaction.handle(event)) this.#apply(effect, dom);
  }

  #apply(effect: Effect, dom: Event): void {
    switch (effect.kind) {
      case "pointer":
        return this.target.pointerAt(effect.at.x, effect.at.y);
      case "preview":
        return this.target.preview(effect.button);
      case "leave":
        return this.target.leave();
      case "click":
        return this.target.click(effect.button);
      case "command":
        return this.target.command(effect.command);
      case "capture":
        return this.canvas.setPointerCapture(effect.pointerId);
      case "panning":
        this.canvas.style.cursor = effect.on ? "grabbing" : "";
        return;
      case "preventDefault":
        return dom.preventDefault();
      default:
        return this.#moveCamera(effect);
    }
  }

  #moveCamera(effect: Effect): void {
    const ndc = ({ x, y }: Point) => this.camera.toNdc(x, y);
    if (effect.kind === "dragPan") this.camera.dragPan(ndc(effect.from), ndc(effect.to));
    if (effect.kind === "panPixels") this.camera.panPixels(effect.dx, effect.dy);
    if (effect.kind === "zoomAt") this.camera.zoomAt(ndc(effect.at), effect.factor);
    this.target.cameraMoved();
  }

  #local(e: MouseEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  #pointerEvent(e: PointerEvent): InputEvent {
    const { pointerId, button, ctrlKey } = e;
    const at = this.#local(e);
    if (e.type === "pointerdown") return { type: "pointerdown", pointerId, button, ctrlKey, ...at };
    if (e.type === "pointerup") return { type: "pointerup", pointerId, ctrlKey, ...at };
    if (e.type === "pointercancel") return { type: "pointercancel", pointerId };
    return { type: "pointermove", ctrlKey, ...at };
  }

  #wheelEvent(e: WheelEvent): InputEvent {
    /** Non-standard; undefined where the browser lacks it. */
    const { wheelDeltaY } = e as WheelEvent & { wheelDeltaY?: number };
    const { deltaX, deltaY, ctrlKey } = e;
    return { type: "wheel", ...this.#local(e), deltaX, deltaY, ctrlKey, wheelDeltaY };
  }
}

const keyEvent = (e: KeyboardEvent): InputEvent => ({
  type: e.type === "keydown" ? "keydown" : "keyup",
  key: e.key,
  code: e.code,
  ctrlKey: e.ctrlKey,
  metaKey: e.metaKey,
  shiftKey: e.shiftKey,
  altKey: e.altKey,
  repeat: e.repeat,
});
