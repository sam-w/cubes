import type { Cell } from "./cell";
import { type Links, endsOf, linksJoining } from "./links";
import { cellsAround } from "./occlusion";
import {
  type Edge,
  EDGES,
  type Face,
  type FaceEdge,
  type Fold,
  faceAcross,
  foldAt,
} from "./surface";
import type { Edit } from "./world";

/**
 * How links on neighbouring faces join up into paths. Pure: no Three.js, no DOM.
 *
 * A path carries on across an edge where the links on both faces that share it reach it.
 */

/** What the path rules need to know about the world. */
export interface LinkWorld {
  has(cell: Cell): boolean;
  linksAt(face: Face): Links | undefined;
}

/** True if the links on `face` reach `edge`. */
function reaches(world: LinkWorld, { face, edge }: FaceEdge): boolean {
  const links = world.linksAt(face);
  return !!links && endsOf(links).includes(edge);
}

/** True if the links on the face across `edge` of `face` reach the edge they share. */
const metAcross = (world: LinkWorld, faceEdge: FaceEdge): boolean =>
  reaches(world, faceAcross(world, faceEdge));

/**
 * How the path carries on across `edge` of `face`: how the surface folds there, if links on
 * both faces reach it, or undefined if the path stops.
 */
export function joinAt(world: LinkWorld, faceEdge: FaceEdge): Fold | undefined {
  if (!reaches(world, faceEdge) || !metAcross(world, faceEdge)) return undefined;
  return foldAt(world, faceEdge);
}

/** The edges of a face that its path carries on across, and how the surface folds at each. */
export type Joins = Partial<Record<Edge, Fold>>;

export function joinsOf(world: LinkWorld, face: Face): Joins {
  const joins: Joins = {};
  for (const edge of EDGES) {
    const fold = joinAt(world, { face, edge });
    if (fold) joins[edge] = fold;
  }
  return joins;
}

/** The edges of `face` that links on the faces around it run up to. */
export const looseEndsAround = (world: LinkWorld, face: Face): Edge[] =>
  EDGES.filter((edge) => metAcross(world, { face, edge }));

/** The links a first click puts on an empty face: ones that join up any loose ends. */
export const firstLinksFor = (world: LinkWorld, face: Face): Links =>
  linksJoining(looseEndsAround(world, face));

/** The cells whose faces can link or join differently after `edit`. */
export function cellsAffectedBy({ added, removed, links }: Edit): Cell[] {
  const edited = [...added, ...removed, ...links.map(({ face }) => face.cell)];
  const cells = new Map<string, Cell>();
  for (const cell of edited.flatMap(cellsAround)) cells.set(cell.join(), cell);
  return [...cells.values()];
}
