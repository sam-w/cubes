import type { Cell } from "./cell";
import type { World } from "./world";

/**
 * Voxel-style ambient occlusion: a face corner darkens for each cube touching it from the
 * side the face looks out to.
 *
 * Each cube stores which of the 27 cells around it (itself included) hold cubes, as a bit
 * mask. The cube shader reads that mask and applies `cornerOcclusion` per face corner;
 * keep the GLSL in `cube-material.ts` in step with this file.
 */

/** Strongest occlusion level, reached when both edge neighbours of a corner exist. */
export const MAX_OCCLUSION = 3;

/** Bit for the neighbour at `offset`, each component in -1..1. */
export const neighbourBit = ([dx, dy, dz]: Cell): number => (dx + 1) * 9 + (dy + 1) * 3 + (dz + 1);

const OFFSETS: readonly Cell[] = [-1, 0, 1].flatMap((dx) =>
  [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dz): Cell => [dx, dy, dz])),
);

/** `cell` and the 26 cells touching it: every cube whose shading changes when `cell` does. */
export const cellsAround = ([x, y, z]: Cell): Cell[] =>
  OFFSETS.map(([dx, dy, dz]): Cell => [x + dx, y + dy, z + dz]);

/** Which cells around `cell` hold cubes, one bit per `neighbourBit`. */
export function occlusionMask(world: World, [x, y, z]: Cell): number {
  let mask = 0;
  for (const offset of OFFSETS) {
    const [dx, dy, dz] = offset;
    if (world.has([x + dx, y + dy, z + dz])) mask |= 1 << neighbourBit(offset);
  }
  return mask >>> 0;
}

/** The two axes lying in a face, in x, y, z order: e.g. x and z for the top face. */
const faceAxes = (normal: Cell): [number, number] => {
  const axis = normal.findIndex((n) => n !== 0);
  const [u, v] = [0, 1, 2].filter((a) => a !== axis);
  return [u!, v!];
};

const offsetFrom = (normal: Cell, steps: [axis: number, sign: number][]): Cell => {
  const offset = [...normal];
  for (const [axis, sign] of steps) offset[axis] = sign;
  return offset as unknown as Cell;
};

/**
 * Occlusion level 0–3 of one face corner. `corner` gives the corner's direction along each
 * of the face's two axes (see `faceAxes`), e.g. [1, -1] on the top face is the +x, -z corner.
 * Two edge neighbours make a full corner whether or not the diagonal one exists.
 */
export function cornerOcclusion(mask: number, normal: Cell, [su, sv]: [number, number]): number {
  const [u, v] = faceAxes(normal);
  const has = (offset: Cell) => (mask >>> neighbourBit(offset)) & 1;
  const side1 = has(offsetFrom(normal, [[u, su]]));
  const side2 = has(offsetFrom(normal, [[v, sv]]));
  if (side1 && side2) return MAX_OCCLUSION;
  const diagonal: [number, number][] = [
    [u, su],
    [v, sv],
  ];
  return side1 + side2 + has(offsetFrom(normal, diagonal));
}
