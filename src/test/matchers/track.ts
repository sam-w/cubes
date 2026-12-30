import { expect } from "vitest";
import type { Cell } from "../../cell";
import type { Vec3 } from "../../picking";
import type { Face, Piece } from "../../track";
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
