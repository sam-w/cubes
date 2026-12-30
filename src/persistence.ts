import type { Cell } from "./cell";
import { type Side, type Piece, isPiece, isSide } from "./track";
import { type TrackChange, World } from "./world";

/** The subset of the Web Storage API we use, so tests can pass a fake. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

const STORAGE_KEY = "cubes:world";
const FORMAT_VERSION = 2;

/** Track on one face: the cube's cell, which side, and the piece. */
type SavedTrack = [x: number, y: number, z: number, side: Side, piece: Piece];

interface SavedWorld {
  version: typeof FORMAT_VERSION;
  cubes: Cell[];
  tracks: SavedTrack[];
}

/** Version 1 had cubes and no track. */
interface SavedWorldV1 {
  version: 1;
  cubes: Cell[];
}

export interface SavedContents {
  cubes: Cell[];
  tracks: TrackChange[];
}

const NOTHING: SavedContents = { cubes: [], tracks: [] };

const isCell = (value: unknown): value is Cell =>
  Array.isArray(value) && value.length === 3 && value.every(Number.isInteger);

const isSavedTrack = (value: unknown): value is SavedTrack =>
  Array.isArray(value) &&
  value.length === 5 &&
  isCell(value.slice(0, 3)) &&
  isSide(value[3]) &&
  isPiece(value[4]);

const toTrackChange = ([x, y, z, side, piece]: SavedTrack): TrackChange => ({
  face: { cell: [x, y, z], side },
  piece,
});

function readContents(data: Partial<SavedWorld> | Partial<SavedWorldV1>): SavedContents {
  if ((data.version !== 1 && data.version !== FORMAT_VERSION) || !Array.isArray(data.cubes)) {
    return NOTHING;
  }
  const tracks = "tracks" in data && Array.isArray(data.tracks) ? data.tracks : [];
  return {
    cubes: data.cubes.filter(isCell),
    tracks: data.version === 1 ? [] : tracks.filter(isSavedTrack).map(toTrackChange),
  };
}

/** Parses saved data, returning nothing for anything missing, corrupt or from another version. */
export function parseSavedWorld(raw: string | null): SavedContents {
  if (!raw) return NOTHING;
  try {
    return readContents(JSON.parse(raw) as Partial<SavedWorld>);
  } catch {
    return NOTHING;
  }
}

export function serializeWorld(world: World): string {
  const tracks = [...world.tracks()].map(([{ cell, side }, piece]): SavedTrack => [
    ...cell,
    side,
    piece,
  ]);
  const saved: SavedWorld = { version: FORMAT_VERSION, cubes: [...world.cells()], tracks };
  return JSON.stringify(saved);
}

/** Builds a world from storage and saves it back after every change. */
export function persistentWorld(store: KeyValueStore): World {
  const world = new World();
  const { cubes, tracks } = parseSavedWorld(store.getItem(STORAGE_KEY));
  world.apply({ add: cubes, tracks });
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
