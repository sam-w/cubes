import type { Vector2 } from "three";
import type { CubeMeshes } from "./cubes";
import type { IsoCamera } from "./iso-camera";
import type { Hit } from "./picking";

/** Reduces what's under the pointer to a plain `Hit`: nearest cube face, else the ground. */
export function pickHit(ndc: Vector2, camera: IsoCamera, cubes: CubeMeshes): Hit | null {
  const [hit] = camera.raycaster(ndc).intersectObject(cubes.mesh, false);
  const cell = hit?.instanceId === undefined ? undefined : cubes.cellAt(hit.instanceId);
  if (hit?.face && cell) {
    const { x, y, z } = hit.face.normal;
    return { kind: "cube", cell, normal: [x, y, z] };
  }
  const ground = camera.groundPointAt(ndc);
  return ground ? { kind: "ground", point: [ground.x, ground.y, ground.z] } : null;
}
