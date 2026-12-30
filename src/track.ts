import { type Cell, cellKey } from "./cell";
import type { Vec3 } from "./picking";

/**
 * Rail track laid on cube faces. Pure data and rules: no Three.js, no DOM.
 *
 * Each face has its own frame: looking at the face from outside, "top" is world up (+y) on
 * the side faces. On the top and bottom faces "top" is a fixed world direction, so track
 * turns with the world when the view rotates.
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

/**
 * A track piece, named by its routes joined with "+". A route "a-b" runs from edge a to edge
 * b (straight across, or a curve round the corner); a route "a" is a stub from edge a to the
 * centre, the stem of a T junction. "cross" is two straights crossing.
 */
export type Piece =
  | "bottom-top"
  | "left-right"
  | "bottom-left"
  | "left-top"
  | "top-right"
  | "right-bottom"
  | "cross"
  | "left-right+bottom"
  | "bottom-top+left"
  | "left-right+top"
  | "bottom-top+right"
  | "bottom-left+top-right"
  | "left-top+right-bottom";

/**
 * The order clicking steps through. After the last piece it wraps round to the first: the
 * face never goes empty from clicking, only when its track is lifted.
 */
export const PIECE_CYCLE: readonly Piece[] = [
  "bottom-top",
  "left-right",
  "bottom-left",
  "left-top",
  "top-right",
  "right-bottom",
  "cross",
  "left-right+bottom",
  "bottom-top+left",
  "left-right+top",
  "bottom-top+right",
  "bottom-left+top-right",
  "left-top+right-bottom",
];

/** One run of rail: between two edges, or from an edge to the centre. */
export type Route = readonly [from: Edge, to?: Edge];

/** The piece after `piece` in the click cycle, wrapping round after the last. */
export const nextPiece = (piece: Piece): Piece =>
  PIECE_CYCLE[(PIECE_CYCLE.indexOf(piece) + 1) % PIECE_CYCLE.length] ?? piece;

export const isPiece = (value: unknown): value is Piece => PIECE_CYCLE.includes(value as Piece);

export const isSide = (value: unknown): value is Side => SIDES.includes(value as Side);

/** The runs of rail a piece is made of. */
export function routesOf(piece: Piece): Route[] {
  if (piece === "cross")
    return [
      ["bottom", "top"],
      ["left", "right"],
    ];
  return piece.split("+").map((route) => route.split("-") as unknown as Route);
}

/** The edges a piece's rails reach. */
export const armsOf = (piece: Piece): Edge[] => [
  ...new Set(routesOf(piece).flatMap((route) => route.filter((edge) => edge !== undefined))),
];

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
