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

/** Where the camera is looking, how far it's zoomed, and how the world is rotated. */
export interface SavedView {
  x: number;
  z: number;
  zoom: number;
  /** Counter-clockwise quarter turns of the world, 0–3. */
  turns: number;
}

/** Wraps any whole number of quarter turns into 0–3. */
export const normalizeTurns = (turns: number): number => ((turns % 4) + 4) % 4;

const VIEW_KEY = "cubes:view";

/** Parses a saved view, returning null for anything missing or malformed. */
export function parseSavedView(raw: string | null): SavedView | null {
  if (!raw) return null;
  try {
    const { x, z, zoom, turns = 0 } = JSON.parse(raw) as Partial<SavedView>;
    const valid = [x, z, zoom].every((n) => Number.isFinite(n)) && zoom! > 0;
    if (!valid || !Number.isInteger(turns)) return null;
    return { x: x!, z: z!, zoom: zoom!, turns: normalizeTurns(turns) };
  } catch {
    return null;
  }
}

export const loadView = (store: KeyValueStore): SavedView | null =>
  parseSavedView(store.getItem(VIEW_KEY));

const VIEW_SAVE_INTERVAL_MS = 250;

/**
 * Saves the camera view at most once per interval, and only when it changed.
 * Call `tick` every frame and `flush` when the page is hidden.
 */
export function createViewSaver(
  store: KeyValueStore,
  getView: () => SavedView,
  now: () => number = () => performance.now(),
) {
  let lastJson = store.getItem(VIEW_KEY);
  let lastSavedAt = Number.NEGATIVE_INFINITY;
  const flush = () => {
    const json = JSON.stringify(getView());
    if (json === lastJson) return;
    store.setItem(VIEW_KEY, json);
    lastJson = json;
    lastSavedAt = now();
  };
  const tick = () => {
    if (now() - lastSavedAt >= VIEW_SAVE_INTERVAL_MS) flush();
  };
  return { tick, flush };
}
