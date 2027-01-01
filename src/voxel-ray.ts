import type { Cell } from "./cell";
import type { Hit, Vec3 } from "./picking";

export interface Ray {
  origin: Vec3;
  /** Need not be normalised. */
  direction: Vec3;
}

type Mutable3 = [number, number, number];

/** Grid-walk state: the current cell and how far along the ray each axis's next boundary is. */
interface Walk {
  cell: Mutable3;
  step: Mutable3;
  /** Distance along the ray to the next cell boundary on each axis. */
  tMax: Mutable3;
  /** Distance along the ray between boundaries on each axis. */
  tDelta: Mutable3;
}

function startWalk(origin: Vec3, dir: Vec3): Walk {
  const cell = origin.map(Math.floor) as Mutable3;
  const step = dir.map(Math.sign) as Mutable3;
  const tDelta = dir.map((d) => (d === 0 ? Infinity : 1 / Math.abs(d))) as Mutable3;
  const tMax = dir.map((d, i) => {
    if (d === 0) return Infinity;
    const boundary = d > 0 ? cell[i]! + 1 : cell[i]!;
    return (boundary - origin[i]!) / d;
  }) as Mutable3;
  return { cell, step, tMax, tDelta };
}

/** Moves into the next cell. Returns the axis crossed and the distance travelled so far. */
function advance(walk: Walk): { axis: number; t: number } {
  const { tMax } = walk;
  const axis = tMax[0] < tMax[1] ? (tMax[0] < tMax[2] ? 0 : 2) : tMax[1] < tMax[2] ? 1 : 2;
  const t = tMax[axis]!;
  walk.cell[axis]! += walk.step[axis]!;
  tMax[axis]! += walk.tDelta[axis]!;
  return { axis, t };
}

/** The face a ray entered through: it points back against the step taken on `axis`. */
function entryNormal(axis: number, step: Mutable3): Vec3 {
  const normal: Mutable3 = [0, 0, 0];
  normal[axis] = -step[axis]!;
  return normal;
}

/**
 * Finds what a ray hits first: the face of a solid cell, or the ground (y = 0) seen from above.
 * Seen from below, with the world tipped over, the ground is see-through.
 * Walks the grid one cell at a time (Amanatides & Woo), so the cost depends on
 * the ray's length, not on how many cubes exist.
 */
export function castRay(
  ray: Ray,
  isSolid: (cell: Cell) => boolean,
  maxDistance = 5000,
): Hit | null {
  const length = Math.hypot(...ray.direction);
  if (length === 0) return null;
  const dir = ray.direction.map((d) => d / length) as Mutable3;
  const walk = startWalk(ray.origin, dir);
  for (;;) {
    const { axis, t } = advance(walk);
    if (t > maxDistance) return null;
    if (walk.cell[1] === -1 && axis === 1 && walk.step[1] < 0) {
      const [ox, , oz] = ray.origin;
      return { kind: "ground", point: [ox + dir[0] * t, 0, oz + dir[2] * t] };
    }
    if (isSolid(walk.cell))
      return { kind: "cube", cell: [...walk.cell], normal: entryNormal(axis, walk.step) };
  }
}
