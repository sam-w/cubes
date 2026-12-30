import { DirectionalLight, Mesh, PlaneGeometry, ShadowMaterial, type Scene, Vector3 } from "three";
import type { IsoCamera } from "./iso-camera";

/**
 * Light hits the top, right and left faces at different strengths so each gets its own shade.
 * It turns with the camera, so the shading on screen stays the same after a rotation.
 */
const SUN_DIRECTION = new Vector3(2, 4, 1).normalize();
const UP = new Vector3(0, 1, 0);
const SHADOW_MAP_SIZE = 2048;
/** Blur radius of shadow edges, in shadow-map texels. */
const SHADOW_SOFTNESS = 4;
const SHADOW_OPACITY = 0.35;
/** Extra world units around the visible area, so shadows of cubes just off screen still land. */
const SHADOW_MARGIN = 8;
/** How far the light sits from the point it looks at; covers tall stacks. */
const LIGHT_DISTANCE = 200;
/** Ground length seen per unit of screen height: 1 / sin(35.26°), the iso camera's pitch. */
const GROUND_STRETCH = Math.sqrt(3);
const GROUND_SIZE = 1000;

/** Half the side of a square, centred on the view target, that covers the whole visible ground. */
const shadowRadius = (camera: IsoCamera): number => {
  const height = camera.visibleHeight;
  return Math.hypot(height * camera.aspect, height * GROUND_STRETCH) / 2 + SHADOW_MARGIN;
};

/** A ground plane that draws nothing but the shadows that fall on it. */
function createShadowGround(): Mesh {
  const material = new ShadowMaterial({
    opacity: SHADOW_OPACITY,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ground = new Mesh(
    new PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2),
    material,
  );
  ground.receiveShadow = true;
  return ground;
}

/** The scene's sun: a shadow-casting light whose shadow area follows the camera. */
export class Sun {
  readonly light = new DirectionalLight("#ffffff", 2.2);
  readonly #ground = createShadowGround();
  readonly #direction = new Vector3();
  readonly #right = new Vector3();
  readonly #up = new Vector3();

  constructor(scene: Scene) {
    const { shadow } = this.light;
    this.light.castShadow = true;
    shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    shadow.radius = SHADOW_SOFTNESS;
    shadow.bias = -0.0005;
    shadow.normalBias = 0.02;
    shadow.camera.near = 1;
    shadow.camera.far = LIGHT_DISTANCE * 2;
    scene.add(this.light, this.light.target, this.#ground);
  }

  /** Re-aims the sun and its shadow area at the current view. */
  follow(camera: IsoCamera): void {
    this.#direction.copy(SUN_DIRECTION).applyAxisAngle(UP, camera.yaw);
    const radius = shadowRadius(camera);
    this.#fitShadowCamera(radius);
    const target = this.#snapToTexels(camera.target, (2 * radius) / SHADOW_MAP_SIZE);
    this.light.target.position.copy(target);
    this.light.position.copy(this.#direction).multiplyScalar(LIGHT_DISTANCE).add(target);
    this.light.target.updateMatrixWorld();
    this.#ground.position.set(Math.round(target.x), 0, Math.round(target.z));
  }

  #fitShadowCamera(radius: number): void {
    const cam = this.light.shadow.camera;
    if (cam.right === radius) return;
    cam.left = -radius;
    cam.right = radius;
    cam.bottom = -radius;
    cam.top = radius;
    cam.updateProjectionMatrix();
  }

  /**
   * Moves `point` across the light's view in whole shadow-map texels, so panning slides the
   * shadow map in steps it can't see instead of making shadow edges shimmer.
   */
  #snapToTexels(point: Vector3, texel: number): Vector3 {
    this.#right.crossVectors(UP, this.#direction).normalize();
    this.#up.crossVectors(this.#direction, this.#right);
    const snap = (axis: Vector3) => Math.round(point.dot(axis) / texel) * texel;
    const along = point.dot(this.#direction);
    return new Vector3()
      .addScaledVector(this.#right, snap(this.#right))
      .addScaledVector(this.#up, snap(this.#up))
      .addScaledVector(this.#direction, along);
  }
}
