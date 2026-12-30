import type { Vector2 } from "three";
import type { IsoCamera } from "./iso-camera";
import type { Hit } from "./picking";
import { castRay } from "./voxel-ray";
import type { World } from "./world";

/** What's under the pointer: the nearest cube face, else the ground. */
export function pickHit(ndc: Vector2, camera: IsoCamera, world: World): Hit | null {
  const { origin, direction } = camera.raycaster(ndc).ray;
  return castRay(
    { origin: [origin.x, origin.y, origin.z], direction: [direction.x, direction.y, direction.z] },
    (cell) => world.has(cell),
  );
}
