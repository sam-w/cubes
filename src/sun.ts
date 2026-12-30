import { DirectionalLight, Mesh, PlaneGeometry, ShadowMaterial, type Scene, Vector3 } from "three";
import type { IsoCamera } from "./iso-camera";
import { receiveShadowsWithoutLeaks, setShadowTexelSize } from "./soft-shadows";

/**
 * Light hits the top and the four sides at different strengths so each gets its own shade.
 * The sun stays fixed in the world: rotating the view changes which shades face the camera,
 * and shadows keep pointing the same way relative to the cubes.
 */
export const SUN_DIRECTION = new Vector3(2, 4, 1).normalize();
const UP = new Vector3(0, 1, 0);
/** The shadow map's horizontal and vertical axes, as seen from the sun. */
const SHADOW_RIGHT = new Vector3().crossVectors(UP, SUN_DIRECTION).normalize();
const SHADOW_UP = new Vector3().crossVectors(SUN_DIRECTION, SHADOW_RIGHT);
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
  material.onBeforeCompile = receiveShadowsWithoutLeaks;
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

  constructor(scene: Scene) {
    const { shadow } = this.light;
    this.light.castShadow = true;
    shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    shadow.radius = SHADOW_SOFTNESS;
    // No depth or normal offsets: back faces cast (three's default), so lit faces can't shadow
    // themselves, and offsets would lift shadows away from contacts. See soft-shadows.ts.
    shadow.bias = 0;
    shadow.normalBias = 0;
    shadow.camera.near = 1;
    shadow.camera.far = LIGHT_DISTANCE * 2;
    scene.add(this.light, this.light.target, this.#ground);
  }

  /** Re-aims the sun and its shadow area at the current view. */
  follow(camera: IsoCamera): void {
    const radius = shadowRadius(camera);
    const texel = (2 * radius) / SHADOW_MAP_SIZE;
    this.#fitShadowCamera(radius);
    setShadowTexelSize(texel);
    const target = this.#snapToTexels(camera.target, texel);
    this.light.target.position.copy(target);
    this.light.position.copy(SUN_DIRECTION).multiplyScalar(LIGHT_DISTANCE).add(target);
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
    const snap = (axis: Vector3) => Math.round(point.dot(axis) / texel) * texel;
    return new Vector3()
      .addScaledVector(SHADOW_RIGHT, snap(SHADOW_RIGHT))
      .addScaledVector(SHADOW_UP, snap(SHADOW_UP))
      .addScaledVector(SUN_DIRECTION, point.dot(SUN_DIRECTION));
  }
}
