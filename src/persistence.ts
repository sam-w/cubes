import type { Cell } from "./cell";
import { type Links, isLinks } from "./links";
import { type Side, isSide } from "./surface";
import { type LinkChange, World } from "./world";

/** The subset of the Web Storage API we use, so tests can pass a fake. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

const STORAGE_KEY = "cubes:world";
const FORMAT_VERSION = 3;

/** The links on one face: the cube's cell, which side, and the links. */
type SavedLinks = [x: number, y: number, z: number, side: Side, links: Links];

interface SavedWorld {
  version: typeof FORMAT_VERSION;
  cubes: Cell[];
  links: SavedLinks[];
}

/** Version 1 had cubes only. Version 2 called links "tracks", and a crossing "cross". */
interface OlderSavedWorld {
  version: 1 | 2;
  cubes: Cell[];
  tracks?: unknown[];
}

export interface SavedContents {
  cubes: Cell[];
  links: LinkChange[];
}

const NOTHING: SavedContents = { cubes: [], links: [] };

const isCell = (value: unknown): value is Cell =>
  Array.isArray(value) && value.length === 3 && value.every(Number.isInteger);

const isSavedLinks = (value: unknown): value is SavedLinks =>
  Array.isArray(value) &&
  value.length === 5 &&
  isCell(value.slice(0, 3)) &&
  isSide(value[3]) &&
  isLinks(value[4]);

const toLinkChange = ([x, y, z, side, links]: SavedLinks): LinkChange => ({
  face: { cell: [x, y, z], side },
  links,
});

/** Version 2 named the crossing "cross"; now it is named by its links, like the rest. */
const fromVersion2 = (saved: unknown) =>
  Array.isArray(saved) && saved[4] === "cross"
    ? [...saved.slice(0, 4), "bottom-top+left-right"]
    : saved;

const readLinks = (saved: unknown, upgrade = (entry: unknown) => entry): LinkChange[] =>
  Array.isArray(saved) ? saved.map(upgrade).filter(isSavedLinks).map(toLinkChange) : [];

function readContents(data: Partial<SavedWorld> | Partial<OlderSavedWorld>): SavedContents {
  if (!Array.isArray(data.cubes)) return NOTHING;
  const cubes = data.cubes.filter(isCell);
  if (data.version === 1) return { cubes, links: [] };
  if (data.version === 2) return { cubes, links: readLinks(data.tracks, fromVersion2) };
  if (data.version === FORMAT_VERSION) return { cubes, links: readLinks(data.links) };
  return NOTHING;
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
  const saved: SavedWorld = {
    version: FORMAT_VERSION,
    cubes: [...world.cells()],
    links: [...world.linkedFaces()].map(([{ cell, side }, links]) => [...cell, side, links]),
  };
  return JSON.stringify(saved);
}

/** Builds a world from storage and saves it back after every change. */
export function persistentWorld(store: KeyValueStore): World {
  const world = new World();
  const { cubes, links } = parseSavedWorld(store.getItem(STORAGE_KEY));
  world.apply({ add: cubes, links });
  world.onChange(() => store.setItem(STORAGE_KEY, serializeWorld(world)));
  return world;
}

/** Where the camera is looking, how far it's zoomed, and how the world is rotated. */
export interface SavedView {
  x: number;
  /** Zero unless a flip about a raised pivot lifted or sank the view's target off the ground. */
  y: number;
  z: number;
  zoom: number;
  /** Counter-clockwise quarter turns of the world, 0–3. */
  turns: number;
  /** True when the world is upside down: flipped a half turn about the screen's horizontal. */
  flipped: boolean;
}

/** Wraps any whole number of quarter turns into 0–3. */
export const normalizeTurns = (turns: number): number => ((turns % 4) + 4) % 4;

const VIEW_KEY = "cubes:view";

/** Parses a saved view, returning null for anything missing or malformed. */
export function parseSavedView(raw: string | null): SavedView | null {
  if (!raw) return null;
  try {
    const { x, y = 0, z, zoom, turns = 0, flipped = false } = JSON.parse(raw) as Partial<SavedView>;
    const valid = [x, y, z, zoom].every((n) => Number.isFinite(n)) && zoom! > 0;
    if (!valid || !Number.isInteger(turns) || typeof flipped !== "boolean") return null;
    return {
      x: x!,
      y,
      z: z!,
      zoom: zoom!,
      turns: normalizeTurns(turns),
      flipped,
    };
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
