import type { Cell } from "../../cell";
import { type Edge, type Face, edgeDirection } from "../../surface";

// Faces

export const topOf = (cell: Cell): Face => ({ cell, side: "+y" });
/** The +X face, which faces right on screen. */
export const rightOf = (cell: Cell): Face => ({ cell, side: "+x" });
/** The +Z face, which faces left on screen. */
export const leftOf = (cell: Cell): Face => ({ cell, side: "+z" });
/** The -X face, hidden from the default view unless something faces it. */
export const backLeftOf = (cell: Cell): Face => ({ cell, side: "-x" });

// Face frames

/** The world direction from a face's centre to one of its edges. */
export const edgeOf = (face: Face, edge: Edge) => edgeDirection(face.side, edge);
