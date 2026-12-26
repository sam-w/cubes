import { OrthographicCamera, Plane, Raycaster, Vector2, Vector3 } from "three";

/** World units visible top-to-bottom at zoom 1. */
const VIEW_HEIGHT = 14;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
/** Camera sits this far along (1,1,1) from its target: true isometric. */
const OFFSET = new Vector3(1, 1, 1).normalize().multiplyScalar(500);
const GROUND = new Plane(new Vector3(0, 1, 0), 0);

/** Fixed-angle isometric camera that pans over the y=0 plane and zooms. */
export class IsoCamera {
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, 1, 2000);
  /** Point on the ground the camera looks at. */
  readonly target = new Vector3();
  readonly #raycaster = new Raycaster();
  readonly #viewport = new Vector2(1, 1);

  constructor() {
    this.update();
  }

  resize(width: number, height: number): void {
    this.#viewport.set(width, height);
    const aspect = width / height;
    this.camera.left = (-VIEW_HEIGHT * aspect) / 2;
    this.camera.right = (VIEW_HEIGHT * aspect) / 2;
    this.camera.top = VIEW_HEIGHT / 2;
    this.camera.bottom = -VIEW_HEIGHT / 2;
    this.update();
  }

  update(): void {
    this.camera.position.copy(this.target).add(OFFSET);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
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
    this.camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.camera.zoom * factor));
    this.update();
    const after = this.groundPointAt(ndc);
    if (!before || !after) return;
    this.target.add(before.sub(after));
    this.update();
  }
}
