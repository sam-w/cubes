import type { Cell } from "../../cell";
import type { Vec3 } from "../../picking";
import { type Ray, castRay } from "../../voxel-ray";
import { worldWith } from "./world";

// Faces and aim points

/** A cube face, named by the world direction it points. "top" is +y, "bottom" is -y. */
export type Face = "top" | "bottom" | "+x" | "-x" | "+z" | "-z";

export const FACE_NORMALS: Record<Face, Vec3> = {
  top: [0, 1, 0],
  bottom: [0, -1, 0],
  "+x": [1, 0, 0],
  "-x": [-1, 0, 0],
  "+z": [0, 0, 1],
  "-z": [0, 0, -1],
};

/** The face a normal points out of, or undefined for anything else. */
export const faceNamed = (normal: Vec3): Face | undefined =>
  (Object.keys(FACE_NORMALS) as Face[]).find((face) =>
    FACE_NORMALS[face].every((n, i) => n === normal[i]),
  );

/** The centre point of a cube face, e.g. `centreOfFace([0, 0, 0], "top")` is (0.5, 1, 0.5). */
export function centreOfFace([x, y, z]: Cell, face: Face): Vec3 {
  const [nx, ny, nz] = FACE_NORMALS[face];
  return [x + 0.5 + nx / 2, y + 0.5 + ny / 2, z + 0.5 + nz / 2];
}

export const topCentreOf = (cell: Cell) => centreOfFace(cell, "top");
/** The right face's centre in the default view (+x). */
export const rightCentreOf = (cell: Cell) => centreOfFace(cell, "+x");
/** The left face's centre in the default view (+z). */
export const leftCentreOf = (cell: Cell) => centreOfFace(cell, "+z");
export const groundPoint = (x: number, z: number): Vec3 => [x, 0, z];

// Rays

/** Far enough back that a ray starts well outside any test scene. */
const RAY_START_DISTANCE = 50;

/**
 * Direction from the scene towards the camera after the world is turned
 * counter-clockwise `turns` times. Written out by hand as an independent check
 * on the camera code, which computes the same thing.
 */
const CAMERA_SIDE: Record<number, Vec3> = {
  0: [1, 1, 1],
  1: [-1, 1, 1],
  2: [-1, 1, -1],
  3: [1, 1, -1],
};

/** The two side faces the camera can see after `turns` counter-clockwise quarter turns. */
export const visibleSides = (turns: number): [Face, Face] => {
  const [x, , z] = CAMERA_SIDE[turns]!;
  return [x > 0 ? "+x" : "-x", z > 0 ? "+z" : "-z"];
};

/** The cell diagonally between `cell` and the camera: one step along each axis towards it. */
export function cellTowardCamera([x, y, z]: Cell, { turns = 0 } = {}): Cell {
  const [dx, dy, dz] = CAMERA_SIDE[turns]!;
  return [x + dx, y + dy, z + dz];
}

/** A camera ray through `point`, for a world turned `turns` times (default: unturned). */
export function aimAt([x, y, z]: Vec3, { turns = 0 } = {}): Ray {
  const [dx, dy, dz] = CAMERA_SIDE[turns]!;
  const d = RAY_START_DISTANCE;
  return { origin: [x + dx * d, y + dy * d, z + dz * d], direction: [-dx, -dy, -dz] };
}

/** A ray pointing straight down onto ground point (x, z). */
export const aimDownAt = (x: number, z: number): Ray => ({
  origin: [x, RAY_START_DISTANCE, z],
  direction: [0, -1, 0],
});

/** A ray from (x, y, z) heading in `direction`, for unusual angles. */
export const rayFrom = (x: number, y: number, z: number, direction: Vec3): Ray => ({
  origin: [x, y, z],
  direction,
});

/** Casts `ray` into a world holding `cells`. */
export function cast(ray: Ray, ...cells: Cell[]) {
  const world = worldWith(...cells);
  return castRay(ray, (cell) => world.has(cell));
}

/** Casts with a short reach, to check the distance limit. */
export const castWithin = (maxDistance: number, ray: Ray) => castRay(ray, () => false, maxDistance);
