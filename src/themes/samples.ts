import type { Cell } from "../cell";
import { type Links, endsOf } from "../links";
import { type Edge, type Face, type Fold, edgeDirection, sideOf } from "../surface";
import { type LinkChange, World } from "../world";

/**
 * Small worlds that show a theme every set of links meeting the faces around it every way.
 * Pure: no Three.js, no DOM. The theme preview page draws them, and the browser tests snapshot
 * each one.
 *
 * A sample is about the top face of the cube at the origin. Every edge its links reach meets
 * the face across the same way: nothing linked there, or a path that joins flat, over an
 * outside fold or up an inside one.
 */

/** How the sample's path meets the faces around it, at every end of its links. */
export type SampleJoin = "unjoined" | Fold;

export const SAMPLE_JOINS: readonly SampleJoin[] = ["unjoined", "flat", "outside", "inside"];

export const isSampleJoin = (value: unknown): value is SampleJoin =>
  SAMPLE_JOINS.includes(value as SampleJoin);

/** The face every sample is about. */
export const SAMPLE_FACE: Face = { cell: [0, 0, 0], side: "+y" };

export interface Sample {
  /** The cube under `SAMPLE_FACE`, then any cubes around it that the joins need. */
  cubes: Cell[];
  /** The links on `SAMPLE_FACE`, then the links that meet them. */
  links: LinkChange[];
}

const add = (a: Cell, b: Cell): Cell => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const UP: Cell = [0, 1, 0];
/** Links straight through `edge`, and out of the opposite edge. */
const straightThrough = (edge: Edge): Links =>
  edge === "left" || edge === "right" ? "left-right" : "bottom-top";

/** What meets `SAMPLE_FACE` across `edge`, joining it with `join`. */
function meetingAt(edge: Edge, join: SampleJoin): Sample {
  const out = edgeDirection(SAMPLE_FACE.side, edge);
  const origin = SAMPLE_FACE.cell;
  if (join === "flat") {
    const beside = add(origin, out);
    return {
      cubes: [beside],
      links: [{ face: { cell: beside, side: "+y" }, links: straightThrough(edge) }],
    };
  }
  if (join === "outside") {
    return {
      cubes: [],
      links: [{ face: { cell: origin, side: sideOf(out) }, links: "bottom-top" }],
    };
  }
  if (join === "inside") {
    const wall = add(add(origin, out), UP);
    const facing = sideOf([-out[0], -out[1], -out[2]]);
    return { cubes: [wall], links: [{ face: { cell: wall, side: facing }, links: "bottom-top" }] };
  }
  return { cubes: [], links: [] };
}

/** The sample showing `links` with every end meeting the face across with `join`. */
export function sampleOf(links: Links, join: SampleJoin): Sample {
  const meetings = endsOf(links).map((edge) => meetingAt(edge, join));
  return {
    cubes: [SAMPLE_FACE.cell, ...meetings.flatMap((m) => m.cubes)],
    links: [{ face: SAMPLE_FACE, links }, ...meetings.flatMap((m) => m.links)],
  };
}

/** A world holding `sample`. */
export function sampleWorld({ cubes, links }: Sample): World {
  const world = new World();
  world.apply({ add: cubes, links });
  return world;
}
