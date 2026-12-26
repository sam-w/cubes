import type { Cell } from "../cell";
import { type Hit, resolveTarget } from "../picking";
import { persistentWorld } from "../persistence";
import { World } from "../world";

// Ray hits
export const topFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [0, 1, 0] });
export const sideFaceOf = (cell: Cell): Hit => ({ kind: "cube", cell, normal: [1, 0, 0] });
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
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

/** Storage holding a world saved with these cubes. */
export const storageWithCubes = (...cubes: Cell[]) =>
  fakeStorage({ "cubes:world": JSON.stringify({ version: 1, cubes }) });

/** Storage holding exactly this raw string, for corrupt-data cases. */
export const storageWithRaw = (raw: string) => fakeStorage({ "cubes:world": raw });

/** Simulates a page reload: a fresh world built from the same storage. */
export const reloadFrom = (storage: ReturnType<typeof fakeStorage>) => persistentWorld(storage);
