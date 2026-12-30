import type { Cell } from "../../cell";
import { Editor } from "../../history";
import type { Face, Piece } from "../../track";
import { World } from "../../world";

export function worldWith(...cells: Cell[]): World {
  const world = new World();
  for (const cell of cells) world.add(cell);
  return world;
}

/**
 * A world with an editor, driven by a chainable script:
 * `editSession([0, 0, 0]).place([1, 0, 0]).cycleTrack(topOf([0, 0, 0]), 3).undo()`.
 */
export function editSession(...cells: Cell[]) {
  const world = worldWith(...cells);
  const editor = new Editor(world);
  const session = {
    world,
    editor,
    place(cell: Cell) {
      editor.place(cell);
      return session;
    },
    remove(cell: Cell) {
      editor.remove(cell);
      return session;
    },
    /** Sets up `piece` on `face` directly, outside the undo history. */
    withTrack(face: Face, piece: Piece) {
      world.apply({ tracks: [{ face, piece }] });
      return session;
    },
    /** Clicks `face` with the track tool `times` times. */
    cycleTrack(face: Face, times = 1) {
      for (let i = 0; i < times; i++) editor.cycleTrack(face);
      return session;
    },
    liftTrack(face: Face) {
      editor.liftTrack(face);
      return session;
    },
    clearTrack() {
      editor.clearTrack();
      return session;
    },
    clear() {
      editor.clear();
      return session;
    },
    undo() {
      editor.undo();
      return session;
    },
    redo() {
      editor.redo();
      return session;
    },
  };
  return session;
}

/** Runs `act` against the world and returns how many change events it fired. */
export function changesDuring(world: World, act: (world: World) => void): number {
  let changes = 0;
  const unsubscribe = world.onChange(() => changes++);
  act(world);
  unsubscribe();
  return changes;
}
