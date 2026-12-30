import type { Cell } from "./cell";
import { type Face, type Piece, sideOf } from "./track";

export type Vec3 = readonly [x: number, y: number, z: number];

/** What the pointer ray hit, already reduced to plain data (no Three.js types). */
export type Hit = { kind: "cube"; cell: Cell; normal: Vec3 } | { kind: "ground"; point: Vec3 };

export type Button = "left" | "right";

/** The tool in use: building cubes, or laying track on their faces. */
export type Mode = "build" | "track";

export type Target =
  | { kind: "place"; cell: Cell }
  | { kind: "remove"; cell: Cell }
  | { kind: "layTrack"; face: Face }
  | { kind: "liftTrack"; face: Face };

/** What the rules need to know about the world. */
export interface Surroundings {
  canPlace(cell: Cell): boolean;
  trackAt(face: Face): Piece | undefined;
}

const OPEN_WORLD: Surroundings = { canPlace: () => true, trackAt: () => undefined };

/** The empty cell on the far side of a face: one step along its normal. */
const cellBeyond = ([x, y, z]: Cell, [nx, ny, nz]: Vec3): Cell => [
  x + Math.round(nx),
  y + Math.round(ny),
  z + Math.round(nz),
];

const groundCell = ([x, , z]: Vec3): Cell => [Math.floor(x), 0, Math.floor(z)];

/** Applies the build or track rules to a ray hit. Returns null when the action does nothing. */
export function resolveTarget(
  hit: Hit | null,
  button: Button,
  mode: Mode = "build",
  world: Surroundings = OPEN_WORLD,
): Target | null {
  if (!hit) return null;
  return mode === "track" ? trackTarget(hit, button, world) : buildTarget(hit, button, world);
}

function buildTarget(hit: Hit, button: Button, world: Surroundings): Target | null {
  if (button === "right") return hit.kind === "cube" ? { kind: "remove", cell: hit.cell } : null;
  const cell = hit.kind === "ground" ? groundCell(hit.point) : cellBeyond(hit.cell, hit.normal);
  return cell[1] >= 0 && world.canPlace(cell) ? { kind: "place", cell } : null;
}

/** Left-click cycles the track on a cube face; right-click lifts it. */
function trackTarget(hit: Hit, button: Button, world: Surroundings): Target | null {
  if (hit.kind !== "cube") return null;
  const face = { cell: hit.cell, side: sideOf(hit.normal) };
  if (button === "left") return { kind: "layTrack", face };
  return world.trackAt(face) ? { kind: "liftTrack", face } : null;
}
