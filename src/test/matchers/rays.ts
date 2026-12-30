import { expect } from "vitest";
import type { Cell } from "../../cell";
import type { Hit } from "../../picking";
import { type Face, FACE_NORMALS, faceNamed } from "../helpers/rays";
import { type MatcherContext, formatCell, result } from "./shared";

interface RayMatchers<R = unknown> {
  /** The ray hits the top face of the cube at `cell`. */
  toHitTopOf(cell: Cell): R;
  /** The ray hits the right face (+x, in the default view) of the cube at `cell`. */
  toHitRightOf(cell: Cell): R;
  /** The ray hits the left face (+z, in the default view) of the cube at `cell`. */
  toHitLeftOf(cell: Cell): R;
  /** The ray hits the given face of the cube at `cell`, named by world direction. */
  toHitFaceOf(cell: Cell, face: Face): R;
  /** The ray reaches the ground at (x, z) without hitting a cube. */
  toHitGroundAt(x: number, z: number): R;
  /** The ray hits nothing at all. */
  toMissEverything(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends RayMatchers<R> {}
}

const GROUND_TOLERANCE = 1e-9;

function describeHit(hit: Hit | null): string {
  if (!hit) return "miss everything";
  if (hit.kind === "ground") return `hit the ground at (${hit.point[0]}, ${hit.point[2]})`;
  const name = faceNamed(hit.normal) ?? formatCell(hit.normal);
  return `hit the ${name} face of ${formatCell(hit.cell)}`;
}

const sameGroundPoint = (actual: Hit | null, x: number, z: number): boolean =>
  actual?.kind === "ground" &&
  Math.abs(actual.point[0] - x) < GROUND_TOLERANCE &&
  Math.abs(actual.point[2] - z) < GROUND_TOLERANCE;

function hitResult(
  ctx: MatcherContext,
  actual: Hit | null,
  expected: Hit | null,
  pass = ctx.equals(actual, expected),
) {
  return result({
    pass,
    isNot: ctx.isNot,
    actual,
    expected,
    describe: describeHit,
    subject: "ray",
  });
}

const faceHit = (cell: Cell, face: Face): Hit => ({
  kind: "cube",
  cell,
  normal: FACE_NORMALS[face],
});

expect.extend({
  toHitTopOf(received: Hit | null, cell: Cell) {
    return hitResult(this, received, faceHit(cell, "top"));
  },
  toHitRightOf(received: Hit | null, cell: Cell) {
    return hitResult(this, received, faceHit(cell, "+x"));
  },
  toHitLeftOf(received: Hit | null, cell: Cell) {
    return hitResult(this, received, faceHit(cell, "+z"));
  },
  toHitFaceOf(received: Hit | null, cell: Cell, face: Face) {
    return hitResult(this, received, faceHit(cell, face));
  },
  toHitGroundAt(received: Hit | null, x: number, z: number) {
    const expected: Hit = { kind: "ground", point: [x, 0, z] };
    return hitResult(this, received, expected, sameGroundPoint(received, x, z));
  },
  toMissEverything(received: Hit | null) {
    return hitResult(this, received, null);
  },
});
