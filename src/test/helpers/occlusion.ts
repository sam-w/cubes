import type { Cell } from "../../cell";
import { cornerOcclusion, occlusionMask } from "../../occlusion";
import type { World } from "../../world";

/** One corner of one face of a cube, for checking how dark ambient occlusion makes it. */
export interface FaceCorner {
  face: string;
  cell: Cell;
  corner: [number, number];
  level: number;
}

const faceCorner =
  (face: string, normal: Cell) =>
  (world: World, cell: Cell, corner: [number, number]): FaceCorner => ({
    face,
    cell,
    corner,
    level: cornerOcclusion(occlusionMask(world, cell), normal, corner),
  });

/** A corner of the top face; `corner` is its [x, z] direction. */
export const topCornerOf = faceCorner("top", [0, 1, 0]);
/** A corner of the +X (screen-right) face; `corner` is its [y, z] direction. */
export const rightCornerOf = faceCorner("right", [1, 0, 0]);
/** A corner of the +Z (screen-left) face; `corner` is its [x, y] direction. */
export const leftCornerOf = faceCorner("left", [0, 0, 1]);
