import { expect } from "vitest";
import type { Cell } from "../../cell";
import type { Vec3 } from "../../picking";
import type { Editor } from "../../history";
import type { World } from "../../world";
import { formatCell, result } from "./shared";

interface WorldMatchers<R = unknown> {
  /** The world holds exactly these cubes, in any order. */
  toHaveCubes(...cells: Cell[]): R;
  /** The middle of the world's cubes is at `point`; `null` for a world with no cubes. */
  toHaveCentreOfVolumeAt(point: Vec3 | null): R;
  /** The editor has an edit to undo. */
  toBeUndoable(): R;
  /** The editor has an undone edit to redo. */
  toBeRedoable(): R;
}

declare module "vitest" {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > extends WorldMatchers<R> {}
}

const sortCells = (cells: Iterable<Cell>): Cell[] =>
  [...cells].toSorted((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);

const describeCubes = (cells: Cell[]): string => `hold [${cells.map(formatCell).join(", ")}]`;

function abilityResult(isNot: boolean, can: boolean, action: "undo" | "redo") {
  const not = isNot ? "not " : "";
  return {
    pass: can,
    message: () => `expected editor ${not}to be able to ${action}, but it ${can ? "can" : "can't"}`,
  };
}

expect.extend({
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
  toHaveCentreOfVolumeAt(received: World, point: Vec3 | null) {
    const actual = received.centreOfVolume;
    return result({
      pass: this.equals(actual, point),
      isNot: this.isNot,
      actual,
      expected: point,
      describe: (p) => (p ? `be centred at ${formatCell(p)}` : "have no centre"),
      subject: "world",
    });
  },
  toBeUndoable(received: Editor) {
    return abilityResult(this.isNot, received.canUndo, "undo");
  },
  toBeRedoable(received: Editor) {
    return abilityResult(this.isNot, received.canRedo, "redo");
  },
});
