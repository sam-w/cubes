import type { Cell } from "../../cell";
import { type Hit, resolveTarget } from "../../picking";
import { type Edge, type Face, type Piece, SIDES, edgeDirection, normalOf } from "../../track";
import { slotBit } from "../../track-slots";
import type { World } from "../../world";
import { worldWith } from "./world";

// Faces

export const topOf = (cell: Cell): Face => ({ cell, side: "+y" });
/** The +X face, which faces right on screen. */
export const rightOf = (cell: Cell): Face => ({ cell, side: "+x" });
/** The +Z face, which faces left on screen. */
export const leftOf = (cell: Cell): Face => ({ cell, side: "+z" });
/** The -X face, hidden from the default view unless something faces it. */
export const backLeftOf = (cell: Cell): Face => ({ cell, side: "-x" });

/** A world with a cube under `face`, track `piece` on it, and any other cubes. */
export function worldWithTrack(face: Face, piece: Piece, ...cells: Cell[]): World {
  const world = worldWith(face.cell, ...cells);
  world.apply({ tracks: [{ face, piece }] });
  return world;
}

// Clicks in track mode, and build clicks that see the world

export const trackClick = (hit: Hit, world?: World) => resolveTarget(hit, "left", "track", world);
export const trackRightClick = (hit: Hit, world?: World) =>
  resolveTarget(hit, "right", "track", world);
export const leftClickIn = (world: World, hit: Hit) => resolveTarget(hit, "left", "build", world);

// Face frames

/** The world direction from a face's centre to one of its edges. */
export const edgeOf = (face: Face, edge: Edge) => edgeDirection(face.side, edge);

// Slots

const perpendicular = (a: readonly number[], b: readonly number[]) =>
  a.every((v, i) => v * (b[i] ?? 0) === 0);

/** `slotBit` for every pair of neighbouring faces of a cube: each of its 12 edges, twice. */
export const slotBitsOfEveryEdge = (): number[] =>
  SIDES.flatMap((a) =>
    SIDES.filter((b) => a !== b && perpendicular(normalOf(a), normalOf(b))).map((b) =>
      slotBit(normalOf(a), normalOf(b)),
    ),
  );
