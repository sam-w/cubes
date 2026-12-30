import type { Cell } from "./cell";
import type { Game } from "./game";
import type { IsoCamera } from "./iso-camera";
import type { SavedView } from "./persistence";
import type { Target, Vec3 } from "./picking";
import type { World } from "./world";

/**
 * Read-only window into the running game for browser tests. Installed as
 * `window.cubesTestHook` only when the page is opened with `?e2e`.
 */
export interface TestHook {
  cubes(): Cell[];
  view(): SavedView;
  /** What a click would do right now, as shown by the hover preview. */
  hoverTarget(): Target | null;
  /** Where a world point appears on screen, in CSS pixels from the canvas's top-left. */
  screenPointOf(point: Vec3): { x: number; y: number };
  /** True once no camera animation is running. */
  isSettled(): boolean;
}

declare global {
  interface Window {
    cubesTestHook?: TestHook;
  }
}

/** Installs the hook when the page URL has `?e2e`. Does nothing otherwise. */
export function installTestHook({
  world,
  camera,
  game,
}: {
  world: World;
  camera: IsoCamera;
  game: Game;
}) {
  if (!new URLSearchParams(location.search).has("e2e")) return;
  window.cubesTestHook = {
    cubes: () => [...world.cells()],
    view: () => camera.view,
    hoverTarget: () => game.hoverTarget,
    screenPointOf: (point) => camera.toScreen(point),
    isSettled: () => camera.isSettled,
  };
}
