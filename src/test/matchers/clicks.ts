import { expect } from "vitest";
import type { Cell } from "../../cell";
import type { Target } from "../../picking";
import { type MatcherContext, formatCell, result } from "./shared";

interface ClickMatchers<R = unknown> {
  /** The click resolves to placing a cube at `cell`. */
  toPlaceAt(cell: Cell): R;
  /** The click resolves to removing the cube at `cell`. */
  toRemoveAt(cell: Cell): R;
  /** The click resolves to no action. */
  toDoNothing(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends ClickMatchers<R> {}
}

const describeTarget = (target: Target | null): string =>
  target ? `${target.kind} at ${formatCell(target.cell)}` : "do nothing";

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
  toDoNothing(received: Target | null) {
    return targetResult(this, received, null);
  },
});
