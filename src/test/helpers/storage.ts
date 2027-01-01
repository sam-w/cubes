import type { Cell } from "../../cell";
import { type SavedView, createViewSaver, persistentWorld } from "../../persistence";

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

export const view = (
  x: number,
  z: number,
  zoom: number,
  turns = 0,
  flipped = false,
): SavedView => ({
  x,
  y: 0,
  z,
  zoom,
  turns,
  flipped,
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
