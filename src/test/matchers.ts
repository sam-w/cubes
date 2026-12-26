import { expect } from "vitest";
import type { Cell } from "../cell";
import type { Target } from "../picking";
import { type KeyValueStore, type SavedView, loadView } from "../persistence";
import type { Editor } from "../history";
import type { World } from "../world";

interface CubeMatchers<R = unknown> {
  /** The click resolves to placing a cube at `cell`. */
  toPlaceAt(cell: Cell): R;
  /** The click resolves to removing the cube at `cell`. */
  toRemoveAt(cell: Cell): R;
  /** The click resolves to no action. */
  toDoNothing(): R;
  /** The world holds exactly these cubes, in any order. */
  toHaveCubes(...cells: Cell[]): R;
  /** Loading from this storage restores exactly this camera view. */
  toRestoreView(view: SavedView): R;
  /** The editor has an edit to undo. */
  toBeUndoable(): R;
  /** The editor has an undone edit to redo. */
  toBeRedoable(): R;
  /** Loading from this storage restores no camera view (the default view is used). */
  toRestoreNoView(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends CubeMatchers<R> {}
}

const sortCells = (cells: Iterable<Cell>): Cell[] =>
  [...cells].toSorted((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);

const describeTarget = (target: Target | null): string =>
  target ? `${target.kind} at [${target.cell.join(", ")}]` : "do nothing";

interface Check<T> {
  pass: boolean;
  isNot: boolean;
  actual: T;
  expected: T;
  describe: (value: T) => string;
  subject: string;
}

function result<T>({ pass, isNot, actual, expected, describe, subject }: Check<T>) {
  const not = isNot ? "not " : "";
  const message = () =>
    `expected ${subject} ${not}to ${describe(expected)}, but it would ${describe(actual)}`;
  return { pass, message, actual, expected };
}

function targetResult(
  ctx: { equals: (a: unknown, b: unknown) => boolean; isNot: boolean },
  actual: Target | null,
  expected: Target | null,
) {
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

const describeCubes = (cells: Cell[]): string =>
  `hold [${cells.map((c) => `[${c.join(", ")}]`).join(", ")}]`;

const describeView = (view: SavedView | null): string =>
  view ? `restore view ${JSON.stringify(view)}` : "restore no view";

function viewResult(
  ctx: { equals: (a: unknown, b: unknown) => boolean; isNot: boolean },
  storage: KeyValueStore,
  expected: SavedView | null,
) {
  const actual = loadView(storage);
  const pass = ctx.equals(actual, expected);
  return result({
    pass,
    isNot: ctx.isNot,
    actual,
    expected,
    describe: describeView,
    subject: "storage",
  });
}

function abilityResult(isNot: boolean, can: boolean, action: "undo" | "redo") {
  return {
    pass: can,
    message: () =>
      `expected editor ${isNot ? "not " : ""}to be able to ${action}, but it ${can ? "can" : "can't"}`,
  };
}

expect.extend({
  toBeUndoable(received: Editor) {
    return abilityResult(this.isNot, received.canUndo, "undo");
  },
  toBeRedoable(received: Editor) {
    return abilityResult(this.isNot, received.canRedo, "redo");
  },
  toRestoreView(received: KeyValueStore, view: SavedView) {
    return viewResult(this, received, view);
  },
  toRestoreNoView(received: KeyValueStore) {
    return viewResult(this, received, null);
  },
  toPlaceAt(received: Target | null, cell: Cell) {
    return targetResult(this, received, { kind: "place", cell });
  },
  toRemoveAt(received: Target | null, cell: Cell) {
    return targetResult(this, received, { kind: "remove", cell });
  },
  toDoNothing(received: Target | null) {
    return targetResult(this, received, null);
  },
  toHaveCubes(received: World, ...cells: Cell[]) {
    const actual = sortCells(received.cells());
    const expected = sortCells(cells);
    const pass = this.equals(actual, expected);
    return result({
      pass,
      isNot: this.isNot,
      actual,
      expected,
      describe: describeCubes,
      subject: "world",
    });
  },
});
