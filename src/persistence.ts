import type { Cell } from "./cell";
import { World } from "./world";

/** The subset of the Web Storage API we use, so tests can pass a fake. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

const STORAGE_KEY = "cubes:world";
const FORMAT_VERSION = 1;

interface SavedWorld {
  version: typeof FORMAT_VERSION;
  cubes: Cell[];
}

const isCell = (value: unknown): value is Cell =>
  Array.isArray(value) && value.length === 3 && value.every(Number.isInteger);

/** Parses saved data, returning no cubes for anything missing, corrupt or from another version. */
export function parseSavedCubes(raw: string | null): Cell[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as Partial<SavedWorld>;
    if (data.version !== FORMAT_VERSION || !Array.isArray(data.cubes)) return [];
    return data.cubes.filter(isCell);
  } catch {
    return [];
  }
}

export const serializeWorld = (world: World): string =>
  JSON.stringify({ version: FORMAT_VERSION, cubes: [...world.cells()] } satisfies SavedWorld);

/** Builds a world from storage and saves it back after every change. */
export function persistentWorld(store: KeyValueStore): World {
  const world = new World();
  for (const cell of parseSavedCubes(store.getItem(STORAGE_KEY))) world.add(cell);
  world.onChange(() => store.setItem(STORAGE_KEY, serializeWorld(world)));
  return world;
}
