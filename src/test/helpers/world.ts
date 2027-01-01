import type { Cell } from "../../cell";
import { Editor } from "../../history";
import type { Links } from "../../links";
import type { Face } from "../../surface";
import { World } from "../../world";

export function worldWith(...cells: Cell[]): World {
  const world = new World();
  for (const cell of cells) world.add(cell);
  return world;
}

/**
 * A world with an editor, driven by a chainable script:
 * `editSession([0, 0, 0]).place([1, 0, 0]).cycleLinks(topOf([0, 0, 0]), 3).undo()`.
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
    /** Sets up `links` on `face` directly, outside the undo history. */
    withLinks(face: Face, links: Links) {
      world.apply({ links: [{ face, links }] });
      return session;
    },
    /** Clicks `face` with the link tool `times` times. */
    cycleLinks(face: Face, times = 1) {
      for (let i = 0; i < times; i++) editor.cycleLinks(face);
      return session;
    },
    unlink(face: Face) {
      editor.unlink(face);
      return session;
    },
    unlinkAll() {
      editor.unlinkAll();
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
