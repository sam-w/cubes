import { expect } from "vitest";
import type { Vec3 } from "../../picking";
import { type Cubes, type FaceEdge, type Fold, foldAt } from "../../surface";
import { formatCell, formatFace, result } from "./shared";

interface SurfaceMatchers<R = unknown> {
  /** A direction vector points along `direction`. */
  toPointAlong(direction: Vec3): R;
  /** The surface turns with `fold` at `edge` of `face`. */
  toFoldAt(faceEdge: FaceEdge, fold: Fold): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends SurfaceMatchers<R> {}
}

expect.extend({
  toPointAlong(received: Vec3, direction: Vec3) {
    const pass = received.every((value, i) => value === direction[i]);
    const not = this.isNot ? "not " : "";
    return {
      pass,
      message: () =>
        `expected direction ${not}to point along ${formatCell(direction)}, but it points along ${formatCell(received)}`,
    };
  },
  toFoldAt(received: Cubes, faceEdge: FaceEdge, fold: Fold) {
    const where = `the ${faceEdge.edge} edge of ${formatFace(faceEdge.face)}`;
    const actual = foldAt(received, faceEdge);
    return result({
      pass: actual === fold,
      isNot: this.isNot,
      actual,
      expected: fold,
      describe: (f: Fold) => (f === "flat" ? `lie flat across ${where}` : `fold ${f} at ${where}`),
      subject: "surface",
    });
  },
});
