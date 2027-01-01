import { type Cell, cellKey } from "./cell";
import type { Vec3 } from "./picking";

/**
 * The surface of the cubes: the faces nothing covers, and how they meet. Pure data and rules:
 * no Three.js, no DOM.
 *
 * Each face has its own frame: looking at the face from outside, "top" is world up (+y) on
 * the side faces. On the top and bottom faces "top" is a fixed world direction, so links turn
 * with the world when the view rotates.
 *
 * Each edge of a visible face is shared with exactly one other visible face: in an inside
 * corner, the side of the cube diagonally beyond; on flat ground, the same side of the next
 * cube along; round an outside corner, the next face of the same cube.
 */

/** Which face of a cube, by its outward normal. */
export type Side = "+x" | "-x" | "+y" | "-y" | "+z" | "-z";

export const SIDES: readonly Side[] = ["+x", "-x", "+y", "-y", "+z", "-z"];

export interface Face {
  cell: Cell;
  side: Side;
}

export type FaceKey = `${number},${number},${number}${Side}`;

/** An edge of a face, in the face's own frame. */
export type Edge = "top" | "right" | "bottom" | "left";

export const EDGES: readonly Edge[] = ["top", "right", "bottom", "left"];

/** An edge of a particular face. */
export interface FaceEdge {
  face: Face;
  edge: Edge;
}

/** What the surface rules need to know about the world. */
export interface Cubes {
  has(cell: Cell): boolean;
}

export const isSide = (value: unknown): value is Side => SIDES.includes(value as Side);

const NORMALS: Record<Side, Vec3> = {
  "+x": [1, 0, 0],
  "-x": [-1, 0, 0],
  "+y": [0, 1, 0],
  "-y": [0, -1, 0],
  "+z": [0, 0, 1],
  "-z": [0, 0, -1],
};

/** The side a face normal points out of. */
export function sideOf([x, y, z]: Vec3): Side {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const az = Math.abs(z);
  if (ay >= ax && ay >= az) return y > 0 ? "+y" : "-y";
  if (ax >= az) return x > 0 ? "+x" : "-x";
  return z > 0 ? "+z" : "-z";
}

export const normalOf = (side: Side): Vec3 => NORMALS[side];

export const faceKey = ({ cell, side }: Face): FaceKey => `${cellKey(cell)}${side}`;

export function parseFaceKey(key: FaceKey): Face {
  const side = key.slice(-2) as Side;
  const [x = 0, y = 0, z = 0] = key.slice(0, -2).split(",").map(Number);
  return { cell: [x, y, z], side };
}

const OPPOSITE: Record<Side, Side> = {
  "+x": "-x",
  "-x": "+x",
  "+y": "-y",
  "-y": "+y",
  "+z": "-z",
  "-z": "+z",
};

/** The cell a face looks out onto. */
export function cellBeyond({ cell: [x, y, z], side }: Face): Cell {
  const [nx, ny, nz] = NORMALS[side];
  return [x + nx, y + ny, z + nz];
}

export const facesOf = (cell: Cell): Face[] => SIDES.map((side) => ({ cell, side }));

/** The neighbours' faces that point into `cell`: a cube there would hide them. */
export const facesCoveredBy = (cell: Cell): Face[] =>
  SIDES.map((side) => ({ cell: cellBeyond({ cell, side }), side: OPPOSITE[side] }));

const cross = ([ax, ay, az]: Vec3, [bx, by, bz]: Vec3): Vec3 => [
  ay * bz - az * by,
  az * bx - ax * bz,
  ax * by - ay * bx,
];

const UPS: Record<Side, Vec3> = {
  "+x": [0, 1, 0],
  "-x": [0, 1, 0],
  "+y": [0, 0, -1],
  "-y": [0, 0, 1],
  "+z": [0, 1, 0],
  "-z": [0, 1, 0],
};

/** World directions of a face's outward normal and of its "top" and "right" edges. */
export function faceFrame(side: Side): { normal: Vec3; up: Vec3; right: Vec3 } {
  const normal = NORMALS[side];
  const up = UPS[side];
  return { normal, up, right: cross(up, normal) };
}

const flip = ([x, y, z]: Vec3): Vec3 => [-x, -y, -z];

/** World direction from a face's centre towards `edge`. */
export function edgeDirection(side: Side, edge: Edge): Vec3 {
  const { up, right } = faceFrame(side);
  const directions: Record<Edge, Vec3> = { top: up, right, bottom: flip(up), left: flip(right) };
  return directions[edge];
}

const add = ([ax, ay, az]: Vec3, [bx, by, bz]: Vec3): Cell => [ax + bx, ay + by, az + bz];
const same = (a: Vec3, b: Vec3) => a.every((value, i) => value === b[i]);

/** The edge of `face` that lies in world direction `direction` from its centre. */
function edgeToward(face: Face, direction: Vec3): FaceEdge {
  const edge = EDGES.find((e) => same(edgeDirection(face.side, e), direction)) ?? "top";
  return { face, edge };
}

/** The visible face across `edge` of `face`, and which of its edges is the shared one. */
export function faceAcross(cubes: Cubes, { face, edge }: FaceEdge): FaceEdge {
  const normal = normalOf(face.side);
  const out = edgeDirection(face.side, edge);
  const diagonal = add(add(face.cell, normal), out);
  if (cubes.has(diagonal)) {
    return edgeToward({ cell: diagonal, side: sideOf(flip(out)) }, flip(normal));
  }
  const beside = add(face.cell, out);
  if (cubes.has(beside)) return edgeToward({ cell: beside, side: face.side }, flip(out));
  return edgeToward({ cell: face.cell, side: sideOf(out) }, normal);
}

/**
 * How the surface turns at a shared edge: "flat" onto a face lying the same way, "outside"
 * over the cube's own edge onto its next face, or "inside" up or down a wall.
 */
export type Fold = "flat" | "outside" | "inside";

/** How the surface turns at `edge` of `face`. */
export function foldAt(cubes: Cubes, faceEdge: FaceEdge): Fold {
  const { face } = faceAcross(cubes, faceEdge);
  if (face.side === faceEdge.face.side) return "flat";
  return same(face.cell, faceEdge.face.cell) ? "outside" : "inside";
}
