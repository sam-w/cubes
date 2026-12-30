import type { Cell } from "../../cell";
import { type Hit, resolveTarget } from "../../picking";

// Ray hits, for testing the click rules without casting real rays

export const topFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [0, 1, 0] });
/** The +X face, which faces right on screen. */
export const rightFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [1, 0, 0] });
/** The +Z face, which faces left on screen. */
export const leftFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [0, 0, 1] });
/** The -Y face, normally hidden from the camera. */
export const bottomFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [0, -1, 0] });
export const groundAt = (x: number, z: number): Hit => ({ kind: "ground", point: [x, 0, z] });

// Clicks

export const leftClick = (hit: Hit | null) => resolveTarget(hit, "left");
export const rightClick = (hit: Hit | null) => resolveTarget(hit, "right");
