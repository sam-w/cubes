import type { Cell } from "../../cell";
import type { Links } from "../../links";
import { type Hit, resolveTarget } from "../../picking";
import type { Face } from "../../surface";
import type { World } from "../../world";
import { worldWith } from "./world";

/** A world with a cube under `face`, `links` on it, and any other cubes. */
export function worldWithLinks(face: Face, links: Links, ...cells: Cell[]): World {
  const world = worldWith(face.cell, ...cells);
  world.apply({ links: [{ face, links }] });
  return world;
}

// Clicks with the link tool, and build clicks that see the world

export const linkToolClick = (hit: Hit, world?: World) => resolveTarget(hit, "left", "link", world);
export const linkToolRightClick = (hit: Hit, world?: World) =>
  resolveTarget(hit, "right", "link", world);
export const leftClickIn = (world: World, hit: Hit) => resolveTarget(hit, "left", "build", world);
