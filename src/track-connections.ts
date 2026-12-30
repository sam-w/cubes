import type { Cell } from "./cell";
import type { Vec3 } from "./picking";
import {
  type Edge,
  type Face,
  type Piece,
  PIECE_CYCLE,
  armsOf,
  edgeDirection,
  normalOf,
  sideOf,
} from "./track";

/**
 * How track on one face meets track on the faces around it. Pure: no Three.js, no DOM.
 *
 * Each edge of a visible face is shared with exactly one other visible face: in an inside
 * corner, the side of the cube diagonally beyond; on flat ground, the same side of the next
 * cube along; round an outside corner, the next face of the same cube.
 */

/** What the connection rules need to know about the world. */
export interface TrackWorld {
  has(cell: Cell): boolean;
  trackAt(face: Face): Piece | undefined;
}

/** An edge of a particular face. */
export interface FaceEdge {
  face: Face;
  edge: Edge;
}

const EDGES: readonly Edge[] = ["top", "right", "bottom", "left"];

const add = ([ax, ay, az]: Vec3, [bx, by, bz]: Vec3): Cell => [ax + bx, ay + by, az + bz];
const negate = ([x, y, z]: Vec3): Vec3 => [-x, -y, -z];
const same = (a: Vec3, b: Vec3) => a.every((value, i) => value === b[i]);

/** The edge of `face` that lies in world direction `direction` from its centre. */
function edgeToward(face: Face, direction: Vec3): FaceEdge {
  const edge = EDGES.find((e) => same(edgeDirection(face.side, e), direction)) ?? "top";
  return { face, edge };
}

/** The visible face across `edge` of `face`, and which of its edges is the shared one. */
export function faceAcross(world: TrackWorld, { face, edge }: FaceEdge): FaceEdge {
  const normal = normalOf(face.side);
  const out = edgeDirection(face.side, edge);
  const diagonal = add(add(face.cell, normal), out);
  if (world.has(diagonal)) {
    return edgeToward({ cell: diagonal, side: sideOf(negate(out)) }, negate(normal));
  }
  const beside = add(face.cell, out);
  if (world.has(beside)) return edgeToward({ cell: beside, side: face.side }, negate(out));
  return edgeToward({ cell: face.cell, side: sideOf(out) }, normal);
}

/** True if the face across `edge` has track running to the middle of the shared edge. */
function isWaiting(world: TrackWorld, faceEdge: FaceEdge): boolean {
  const across = faceAcross(world, faceEdge);
  const piece = world.trackAt(across.face);
  return !!piece && armsOf(piece).includes(across.edge);
}

/**
 * How track crossing an edge carries on: onto a face lying the same way ("flat"), over the
 * cube's own edge onto its next face ("outside", the rail digs into the edge), or up or down a
 * wall ("inside", the rail lifts off the corner).
 */
export type Bend = "flat" | "outside" | "inside";

/** How track joins up across `edge` of `face`, or undefined if nothing meets it there. */
export function bendAt(world: TrackWorld, faceEdge: FaceEdge): Bend | undefined {
  if (!isWaiting(world, faceEdge)) return undefined;
  const { face } = faceAcross(world, faceEdge);
  if (face.side === faceEdge.face.side) return "flat";
  return same(face.cell, faceEdge.face.cell) ? "outside" : "inside";
}

/** The bends at each of `face`'s edges that track joins up across. */
export function bendsOf(world: TrackWorld, face: Face): Partial<Record<Edge, Bend>> {
  const bends: Partial<Record<Edge, Bend>> = {};
  for (const edge of EDGES) {
    const bend = bendAt(world, { face, edge });
    if (bend) bends[edge] = bend;
  }
  return bends;
}

/** The edges of `face` that track on neighbouring faces runs up to. */
export const waitingEdges = (world: TrackWorld, face: Face): Edge[] =>
  EDGES.filter((edge) => isWaiting(world, { face, edge }));

/**
 * The piece that meets every one of `edges`: the first in the cycle joining exactly those
 * edges (a turn, a straight, a T junction, the crossroads), or for a single edge the first
 * that reaches it (a straight through it).
 */
export function pieceJoining(edges: readonly Edge[]): Piece {
  const reaches = (piece: Piece) => edges.every((edge) => armsOf(piece).includes(edge));
  const exact = PIECE_CYCLE.find((p) => reaches(p) && armsOf(p).length === edges.length);
  return exact ?? PIECE_CYCLE.find(reaches) ?? "cross";
}

/** The piece a first click lays on an empty face: one that joins up any waiting track. */
export function firstPieceFor(world: TrackWorld, face: Face): Piece {
  return pieceJoining(waitingEdges(world, face));
}
