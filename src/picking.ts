import type { Cell } from "./cell";

export type Vec3 = readonly [x: number, y: number, z: number];

/** What the pointer ray hit, already reduced to plain data (no Three.js types). */
export type Hit = { kind: "cube"; cell: Cell; normal: Vec3 } | { kind: "ground"; point: Vec3 };

export type Button = "left" | "right";

export type Target = { kind: "place"; cell: Cell } | { kind: "remove"; cell: Cell };

/** The empty cell on the far side of a face: one step along its normal. */
const cellBeyond = ([x, y, z]: Cell, [nx, ny, nz]: Vec3): Cell => [
  x + Math.round(nx),
  y + Math.round(ny),
  z + Math.round(nz),
];

const groundCell = ([x, , z]: Vec3): Cell => [Math.floor(x), 0, Math.floor(z)];

/** Applies the build rules to a ray hit. Returns null when the action does nothing. */
export function resolveTarget(hit: Hit | null, button: Button): Target | null {
  if (!hit) return null;
  if (button === "right") return hit.kind === "cube" ? { kind: "remove", cell: hit.cell } : null;
  if (hit.kind === "ground") return { kind: "place", cell: groundCell(hit.point) };
  const cell = cellBeyond(hit.cell, hit.normal);
  return cell[1] >= 0 ? { kind: "place", cell } : null;
}
