import type { Cell } from "../../cell";
import { endsOf } from "../../links";
import { type LinkWorld, joinAt } from "../../paths";
import type { Vec3 } from "../../picking";
import { type Edge, type Side, SIDES, edgeDirection, normalOf, sideOf } from "../../surface";
import { RAIL_WIDTH } from "./rails";

/**
 * Slots cut into a cube's edges, where rails bend over an outside fold and dip below the
 * corner. Pure: no Three.js, no DOM.
 *
 * Each of a cube's 12 edges has a bit (`slotBit`); the cube shader reads the mask and leaves
 * out the slot from both faces, and `SlotMeshes` draws its floor and walls. Keep the GLSL in
 * `slot-shader.ts` in step with this file.
 */

/** How wide the slot is, so the rail has a little room either side. */
export const SLOT_WIDTH = RAIL_WIDTH * 1.4;

/** The bit for the edge between the faces with normals `a` and `b`. */
export function slotBit(a: Vec3, b: Vec3): number {
  const corner = a.map((v, i) => v + b[i]!);
  const axis = corner.findIndex((v) => v === 0);
  const i = (axis + 1) % 3;
  const j = (axis + 2) % 3;
  return axis * 4 + (corner[i]! > 0 ? 1 : 0) + (corner[j]! > 0 ? 2 : 0);
}

/** The edges of `cell` with slots, each named by the two faces that share it. */
export function slotsOf(world: LinkWorld, cell: Cell): [Side, Side][] {
  const slots = new Map<number, [Side, Side]>();
  for (const side of SIDES) {
    const links = world.linksAt({ cell, side });
    for (const edge of links ? endsOf(links) : []) {
      const other = overEdge(world, cell, side, edge);
      if (other) slots.set(slotBit(normalOf(side), normalOf(other)), [side, other]);
    }
  }
  return [...slots.values()];
}

/** The cube's next face, if the path carries on over `edge` of `side` onto it. */
function overEdge(world: LinkWorld, cell: Cell, side: Side, edge: Edge): Side | undefined {
  if (joinAt(world, { face: { cell, side }, edge }) !== "outside") return undefined;
  return sideOf(edgeDirection(side, edge));
}

/** The slots of `cell` as a bit mask, one bit per `slotBit`. */
export const slotMask = (world: LinkWorld, cell: Cell): number =>
  slotsOf(world, cell).reduce((mask, [a, b]) => mask | (1 << slotBit(normalOf(a), normalOf(b))), 0);
