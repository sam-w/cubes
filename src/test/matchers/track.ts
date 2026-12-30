import { expect } from "vitest";
import type { Cell } from "../../cell";
import type { Vec3 } from "../../picking";
import type { Face, Piece, Side } from "../../track";
import { type Bend, type FaceEdge, bendAt } from "../../track-connections";
import { slotsOf } from "../../track-slots";
import type { World } from "../../world";
import { type MatcherContext, formatCell, formatFace, result } from "./shared";

interface TrackMatchers<R = unknown> {
  /** The world has `piece` laid on `face`. */
  toHaveTrack(face: Face, piece: Piece): R;
  /** The world has no track on `face`. */
  toHaveNoTrack(face: Face): R;
  /** The world refuses a cube in `cell`, because it would hide track. */
  toBlockPlacingAt(cell: Cell): R;
  /** A direction vector points along `direction`. */
  toPointAlong(direction: Vec3): R;
  /** Track crossing `edge` of `face` carries on with a `bend` (or doesn't join up, for none). */
  toBendAt(faceEdge: FaceEdge, bend: Bend | "none"): R;
  /** The world has a slot cut in `cell`'s edge between faces `sides`. */
  toHaveSlotAt(cell: Cell, sides: [Side, Side]): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends TrackMatchers<R> {}
}

function trackResult(ctx: MatcherContext, world: World, face: Face, expected: Piece | null) {
  const actual = world.trackAt(face) ?? null;
  return result({
    pass: actual === expected,
    isNot: ctx.isNot,
    actual,
    expected,
    describe: (piece: Piece | null) =>
      piece ? `have ${piece} track on ${formatFace(face)}` : `have no track on ${formatFace(face)}`,
    subject: "world",
  });
}

expect.extend({
  toHaveTrack(received: World, face: Face, piece: Piece) {
    return trackResult(this, received, face, piece);
  },
  toHaveNoTrack(received: World, face: Face) {
    return trackResult(this, received, face, null);
  },
  toBlockPlacingAt(received: World, cell: Cell) {
    const blocked = !received.canPlace(cell);
    const not = this.isNot ? "not " : "";
    return {
      pass: blocked,
      message: () =>
        `expected world ${not}to block a cube at ${formatCell(cell)}, but it ${blocked ? "does" : "allows one"}`,
    };
  },
  toBendAt(received: World, faceEdge: FaceEdge, bend: Bend | "none") {
    const where = `the ${faceEdge.edge} edge of ${formatFace(faceEdge.face)}`;
    const describe = (b: Bend | "none") =>
      b === "none" ? `not join up across ${where}` : `bend ${b} across ${where}`;
    const actual = bendAt(received, faceEdge) ?? "none";
    return result({
      pass: actual === bend,
      isNot: this.isNot,
      actual,
      expected: bend,
      describe,
      subject: "track",
    });
  },
  toHaveSlotAt(received: World, cell: Cell, [a, b]: [Side, Side]) {
    const slots = slotsOf(received, cell);
    const pass = slots.some((s) => s.includes(a) && s.includes(b));
    const not = this.isNot ? "not " : "";
    const found = slots.map((s) => s.join("/")).join(", ") || "none";
    return {
      pass,
      message: () =>
        `expected world ${not}to have a slot in the ${a}/${b} edge of ${formatCell(cell)}, but its slots are: ${found}`,
    };
  },
  toPointAlong(received: Vec3, direction: Vec3) {
    const pass = received.every((value, i) => value === direction[i]);
    const not = this.isNot ? "not " : "";
    return {
      pass,
      message: () =>
        `expected direction ${not}to point along ${formatCell(direction)}, but it points along ${formatCell(received)}`,
    };
  },
});
