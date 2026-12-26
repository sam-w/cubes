import type { Cell } from "../cell";
import { type Hit, resolveTarget } from "../picking";
import { type SavedView, createViewSaver, persistentWorld } from "../persistence";
import { Editor } from "../history";
import { World } from "../world";

// Ray hits
export const topFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [0, 1, 0] });
/** The +X face, which faces right on screen. */
export const rightFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [1, 0, 0] });
/** The +Z face, which faces left on screen. */
export const leftFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [0, 0, 1] });
/** The -Y face, normally hidden from the camera. */
export const bottomFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [0, -1, 0] });
export const groundAt = (x: number, z: number): Hit => ({ kind: "ground", point: [x, 0, z] });

// Clicks
export const leftClick = (hit: Hit | null) => resolveTarget(hit, "left");
export const rightClick = (hit: Hit | null) => resolveTarget(hit, "right");

// Worlds
export function worldWith(...cells: Cell[]): World {
  const world = new World();
  for (const cell of cells) world.add(cell);
  return world;
}

/**
 * A world with an editor, driven by a chainable script:
 * `editSession([0, 0, 0]).place([1, 0, 0]).undo()`.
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

// Storage

/** An in-memory stand-in for `sessionStorage`. */
export function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage = {
    /** Number of setItem calls, to check that saving is throttled. */
    writes: 0,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.writes++;
      data.set(key, value);
    },
  };
  return storage;
}

export type FakeStorage = ReturnType<typeof fakeStorage>;

/** Storage holding a world saved with these cubes. */
export const storageWithCubes = (...cubes: Cell[]) =>
  fakeStorage({ "cubes:world": JSON.stringify({ version: 1, cubes }) });

/** Storage holding exactly this raw string, for corrupt-data cases. */
export const storageWithRaw = (raw: string) => fakeStorage({ "cubes:world": raw });

/** Simulates a page reload: a fresh world built from the same storage. */
export const reloadFrom = (storage: FakeStorage) => persistentWorld(storage);

/** Storage holding this saved camera view, or raw text for corrupt-data cases. */
export const storageWithView = (view: SavedView | string) =>
  fakeStorage({ "cubes:view": typeof view === "string" ? view : JSON.stringify(view) });

export const view = (x: number, z: number, zoom: number, turns = 0): SavedView => ({
  x,
  z,
  zoom,
  turns,
});

/**
 * A view saver wired to fake storage and a fake clock, driven by a chainable script:
 * `cameraSession().tick().moveTo(view(5, 5, 1)).wait(100).tick()`.
 */
export function cameraSession() {
  const storage = fakeStorage();
  let time = 0;
  let current = view(0, 0, 1);
  const saver = createViewSaver(
    storage,
    () => current,
    () => time,
  );
  const session = {
    storage,
    moveTo(next: SavedView) {
      current = next;
      return session;
    },
    wait(ms: number) {
      time += ms;
      return session;
    },
    tick() {
      saver.tick();
      return session;
    },
    flush() {
      saver.flush();
      return session;
    },
  };
  return session;
}
