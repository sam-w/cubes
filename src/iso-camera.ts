import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from "three";
import { type SavedView, normalizeTurns } from "./persistence";
import type { Vec3 } from "./picking";
import { Tween } from "./tween";

/** World units visible top-to-bottom at zoom 1. */
const VIEW_HEIGHT = 14;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
/**
 * Vertical field of view in degrees. Small, so the view is nearly isometric with
 * just a hint of perspective. Raise it for stronger perspective.
 */
const FOV = 10;
/** Isometric viewing direction before rotation: the camera looks along -(1,1,1). */
const BASE_DIRECTION = new Vector3(1, 1, 1).normalize();
const UP = new Vector3(0, 1, 0);
const QUARTER_TURN = Math.PI / 2;
/** Length of the 90° rotation animation. Zero when the user prefers reduced motion. */
const ROTATION_MS = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220;
const GROUND = new Plane(new Vector3(0, 1, 0), 0);

const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** Distance from target that shows `VIEW_HEIGHT / zoom` world units at the target. */
const distanceFor = (zoom: number): number =>
  VIEW_HEIGHT / zoom / (2 * Math.tan((FOV * Math.PI) / 360));

/**
 * Fixed-angle, near-isometric camera that pans over the y=0 plane.
 * Zoom moves the camera closer (dolly), so the perspective stays equally subtle at every zoom.
 */
export class IsoCamera {
  readonly camera = new PerspectiveCamera(FOV, 1, 0.5, 5000);
  /** Point on the ground the camera looks at. */
  readonly target = new Vector3();
  #zoom = 1;
  /** Counter-clockwise quarter turns of the world, 0–3. */
  #turns = 0;
  /**
   * Animated camera yaw in radians. Its target keeps accumulating rather than
   * wrapping, so each rotation always animates the short way round.
   */
  readonly #yaw = new Tween(0);
  #now = 0;
  readonly #raycaster = new Raycaster();
  readonly #viewport = new Vector2(1, 1);
  readonly #listeners = new Set<() => void>();

  constructor() {
    this.update();
  }

  resize(width: number, height: number): void {
    this.#viewport.set(width, height);
    this.camera.aspect = width / height;
    this.update();
  }

  /** Current (possibly mid-animation) camera rotation about the vertical axis, in radians. */
  get yaw(): number {
    return this.#yaw.sample(this.#now);
  }

  /**
   * Starts rotating the world by quarter turns (positive = counter-clockwise) about the
   * screen centre. Turning the world counter-clockwise orbits the camera clockwise,
   * hence the minus.
   */
  rotate(quarterTurns: number): void {
    this.#turns = normalizeTurns(this.#turns + quarterTurns);
    this.#yaw.to(this.#yaw.target - quarterTurns * QUARTER_TURN, this.#now, ROTATION_MS);
    this.update();
  }

  /** True once no rotation animation is running. */
  get isSettled(): boolean {
    return !this.#yaw.isActive(this.#now);
  }

  /** Advances animations to `now` (ms), telling listeners if the view moved. */
  tick(now: number): void {
    const wasAnimating = this.#yaw.isActive(this.#now);
    this.#now = now;
    if (wasAnimating) this.update();
  }

  /** Calls `listener` whenever the view changes. Returns an unsubscribe function. */
  onChange(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Recomputes the camera from the view, and tells listeners it changed. */
  update(): void {
    const direction = BASE_DIRECTION.clone().applyAxisAngle(UP, this.yaw);
    this.camera.position.copy(direction).multiplyScalar(distanceFor(this.#zoom)).add(this.target);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    for (const listener of this.#listeners) listener();
  }

  get view(): SavedView {
    return { x: this.target.x, z: this.target.z, zoom: this.#zoom, turns: this.#turns };
  }

  setView({ x, z, zoom, turns }: SavedView): void {
    this.target.set(x, 0, z);
    this.#zoom = clampZoom(zoom);
    this.#turns = normalizeTurns(turns);
    this.#yaw.jump(-this.#turns * QUARTER_TURN);
    this.update();
  }

  /** Moves the view, keeping its zoom and rotation, so `point` sits at the centre of the screen. */
  centreOn([x, y, z]: Vec3): void {
    const direction = BASE_DIRECTION.clone().applyAxisAngle(UP, this.yaw);
    const back = y / direction.y;
    this.target.set(x - direction.x * back, 0, z - direction.z * back);
    this.update();
  }

  /** World units visible top-to-bottom at the view target. */
  get visibleHeight(): number {
    return VIEW_HEIGHT / this.#zoom;
  }

  /** Viewport width divided by height. */
  get aspect(): number {
    return this.camera.aspect;
  }

  /** Approximate on-screen size of one world unit, in CSS pixels. */
  get pixelsPerUnit(): number {
    return (this.#viewport.y * this.#zoom) / VIEW_HEIGHT;
  }

  /** Where a world point appears on the canvas, in CSS pixels from its top-left. */
  toScreen([x, y, z]: Vec3): { x: number; y: number } {
    const ndc = new Vector3(x, y, z).project(this.camera);
    return { x: ((ndc.x + 1) / 2) * this.#viewport.x, y: ((1 - ndc.y) / 2) * this.#viewport.y };
  }

  /** Converts canvas pixel coordinates to normalised device coordinates. */
  toNdc(px: number, py: number): Vector2 {
    return new Vector2((px / this.#viewport.x) * 2 - 1, -(py / this.#viewport.y) * 2 + 1);
  }

  raycaster(ndc: Vector2): Raycaster {
    this.#raycaster.setFromCamera(ndc, this.camera);
    return this.#raycaster;
  }

  groundPointAt(ndc: Vector2): Vector3 | null {
    return this.raycaster(ndc).ray.intersectPlane(GROUND, new Vector3());
  }

  /** Moves the view so the ground point under `from` ends up under `to`. */
  dragPan(from: Vector2, to: Vector2): void {
    const a = this.groundPointAt(from);
    const b = this.groundPointAt(to);
    if (!a || !b) return;
    this.target.add(a.sub(b));
    this.update();
  }

  /** Moves the view by a screen-space distance in pixels (y down). */
  panPixels(dx: number, dy: number): void {
    const centre = new Vector2(0, 0);
    const offset = new Vector2((dx / this.#viewport.x) * 2, -(dy / this.#viewport.y) * 2);
    this.dragPan(offset, centre);
  }

  /** Zooms by `factor`, keeping the ground point under `ndc` fixed on screen. */
  zoomAt(ndc: Vector2, factor: number): void {
    const before = this.groundPointAt(ndc);
    this.#zoom = clampZoom(this.#zoom * factor);
    this.update();
    const after = this.groundPointAt(ndc);
    if (!before || !after) return;
    this.target.add(before.sub(after));
    this.update();
  }
}
