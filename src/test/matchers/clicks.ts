import { expect } from "vitest";
import type { Cell } from "../../cell";
import type { Target } from "../../picking";
import type { Face } from "../../track";
import { type MatcherContext, formatCell, formatFace, result } from "./shared";

interface ClickMatchers<R = unknown> {
  /** The click resolves to placing a cube at `cell`. */
  toPlaceAt(cell: Cell): R;
  /** The click resolves to removing the cube at `cell`. */
  toRemoveAt(cell: Cell): R;
  /** The click resolves to laying (the next piece of) track on `face`. */
  toLayTrackOn(face: Face): R;
  /** The click resolves to taking the track off `face`. */
  toLiftTrackFrom(face: Face): R;
  /** The click resolves to no action. */
  toDoNothing(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends ClickMatchers<R> {}
}

function describeTarget(target: Target | null): string {
  if (!target) return "do nothing";
  if (target.kind === "layTrack") return `lay track on ${formatFace(target.face)}`;
  if (target.kind === "liftTrack") return `lift track from ${formatFace(target.face)}`;
  return `${target.kind} at ${formatCell(target.cell)}`;
}

function targetResult(ctx: MatcherContext, actual: Target | null, expected: Target | null) {
  const pass = ctx.equals(actual, expected);
  return result({
    pass,
    isNot: ctx.isNot,
    actual,
    expected,
    describe: describeTarget,
    subject: "click",
  });
}

expect.extend({
  toPlaceAt(received: Target | null, cell: Cell) {
    return targetResult(this, received, { kind: "place", cell });
  },
  toRemoveAt(received: Target | null, cell: Cell) {
    return targetResult(this, received, { kind: "remove", cell });
  },
  toLayTrackOn(received: Target | null, face: Face) {
    return targetResult(this, received, { kind: "layTrack", face });
  },
  toLiftTrackFrom(received: Target | null, face: Face) {
    return targetResult(this, received, { kind: "liftTrack", face });
  },
  toDoNothing(received: Target | null) {
    return targetResult(this, received, null);
  },
});
