import type { Vec3 } from "./picking";
import {
  type Edge,
  type Face,
  type Piece,
  type Route,
  edgeDirection,
  normalOf,
  routesOf,
} from "./track";
import type { Bend } from "./track-connections";

/**
 * Where a face's rails run, as straight bars. Pure: no Three.js, no DOM.
 *
 * A turn on a face is a quarter circle of radius `TURN_RADIUS` round the face's centre, which
 * leaves a straight run of `BEND_RUN` before each edge. Where track carries on onto a face
 * lying a different way, both faces give up that straight run to a quarter circle of radius
 * `BEND_RUN` from one face to the other: dipping into the cube's edge round an outside corner,
 * lifting off the corner of an inside one. Each face draws its half, up to the halfway angle.
 */

export const RAIL_WIDTH = 0.1;
export const RAIL_THICKNESS = 0.02;
/** How far rails sit off the face, so they don't flicker into it. */
export const LIFT = 0.01;
/** The straight run before each edge, given up to a bend where track changes faces. */
export const BEND_RUN = 1 / 6;
/** Radius of a turn on a face: what is left of the half cube after the straight run. */
export const TURN_RADIUS = 0.5 - BEND_RUN;

const TURN_SEGMENTS = 8;
/** Bars in each face's half of a bend. */
const BEND_SEGMENTS = 4;
/**
 * How far curve bars run past each end, so there are no gaps on the outside of a joint. Past
 * the curve's own ends they run on along the rail it meets.
 */
const JOINT_OVERLAP = RAIL_WIDTH / 4;

/** A straight run of rail between two points, its top facing `normal`. */
export interface Bar {
  from: Vec3;
  to: Vec3;
  normal: Vec3;
}

/** Which of a face's edges track carries on across, and how. */
export type Bends = Partial<Record<Edge, Bend>>;

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const sub = (a: Vec3, b: Vec3): Vec3 => add(a, scale(b, -1));
const along = (from: Vec3, ...steps: [Vec3, number][]): Vec3 =>
  steps.reduce((p, [d, s]) => add(p, scale(d, s)), from);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(...a));

/**
 * A quarter circle (or the part from `start` to `end` radians of one) cutting the right-angled
 * corner at `corner`, between the rails leaving it along `toA` and `toB`. It starts on the
 * `toA` rail, `radius` from the corner.
 */
interface Fillet {
  corner: Vec3;
  toA: Vec3;
  toB: Vec3;
  radius: number;
  start: number;
  end: number;
  segments: number;
  /** Which way the rail's top faces: fixed for a turn lying on a face, else away from the curve's axis. */
  top?: Vec3;
}

function filletBars({ corner, toA, toB, radius, start, end, segments, top }: Fillet): Bar[] {
  const centre = along(corner, [toA, radius], [toB, radius]);
  const pointAt = (step: number): Vec3 => {
    const angle = start + (step / segments) * (end - start);
    return along(centre, [toB, -radius * Math.cos(angle)], [toA, -radius * Math.sin(angle)]);
  };
  const bars: Bar[] = [];
  for (let i = 0; i < segments; i++) {
    const [from, to] = [pointAt(i), pointAt(i + 1)];
    const normal = top ?? unit(sub(scale(add(from, to), 0.5), centre));
    bars.push(stretch({ from, to, normal }, JOINT_OVERLAP, JOINT_OVERLAP));
  }
  return bars;
}

/** Lengthens a bar by `before` at its start and `after` at its end. */
function stretch({ from, to, normal }: Bar, before: number, after: number): Bar {
  const direction = unit(sub(to, from));
  return { from: along(from, [direction, -before]), to: along(to, [direction, after]), normal };
}

/** The middle of a face, before the rails' lift. */
function middleOf({ cell: [x, y, z], side }: Face): Vec3 {
  return along([x + 0.5, y + 0.5, z + 0.5], [normalOf(side), 0.5]);
}

/** Every bar of `piece` on `face`, with its ends bent where `bends` say track changes faces. */
export const railsOf = (face: Face, piece: Piece, bends: Bends = {}): Bar[] =>
  routesOf(piece).flatMap((route) => routeBars(face, route, bends));

function routeBars(face: Face, [from, to]: Route, bends: Bends): Bar[] {
  const normal = normalOf(face.side);
  const centre = along(middleOf(face), [normal, LIFT]);
  const a = edgeDirection(face.side, from);
  const b = to && edgeDirection(face.side, to);
  const ends = (start: number) =>
    [from, to].flatMap((e) => (e ? railToEdge(face, e, bends, start) : []));
  if (!b || dot(a, b) !== 0) return ends(0);
  const turn = { corner: centre, toA: a, toB: b, radius: TURN_RADIUS, top: normal };
  return [
    ...filletBars({ ...turn, start: 0, end: Math.PI / 2, segments: TURN_SEGMENTS }),
    ...ends(TURN_RADIUS),
  ];
}

/** The rail from `start` out from the centre to `edge`: straight, then any bend. */
function railToEdge(face: Face, edge: Edge, bends: Bends, start: number): Bar[] {
  const normal = normalOf(face.side);
  const out = edgeDirection(face.side, edge);
  const centre = along(middleOf(face), [normal, LIFT]);
  const bend = bends[edge];
  const bent = bend === "outside" || bend === "inside";
  const stop = bent ? 0.5 - BEND_RUN : 0.5;
  const bars: Bar[] = [];
  if (stop > start)
    bars.push({ from: along(centre, [out, start]), to: along(centre, [out, stop]), normal });
  if (bent) bars.push(...bendBars(face, edge, bend));
  return bars;
}

/** This face's half of the bend onto the face across `edge`. */
function bendBars(face: Face, edge: Edge, bend: "outside" | "inside"): Bar[] {
  const normal = normalOf(face.side);
  const out = edgeDirection(face.side, edge);
  const sign = bend === "outside" ? 1 : -1;
  const edgeMiddle = along(middleOf(face), [out, 0.5]);
  return filletBars({
    // Where this face's rail would meet the next face's, LIFT off each.
    corner: along(edgeMiddle, [normal, LIFT], [out, sign * LIFT]),
    toA: scale(out, -1),
    toB: scale(normal, -sign),
    radius: BEND_RUN + sign * LIFT,
    start: 0,
    end: Math.PI / 4,
    segments: BEND_SEGMENTS,
  });
}
