import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import {
  type Edge,
  type Face,
  type FaceKey,
  type Piece,
  type Route,
  edgeDirection,
  faceFrame,
  faceKey,
  routesOf,
} from "./track";
import type { TrackEdit } from "./world";

const RAIL_COLOR = "#2b2118";
const RAIL_WIDTH = 0.1;
const RAIL_THICKNESS = 0.02;
/** How far rails sit off the face, so they don't flicker into it. */
const LIFT = 0.01;
/** Straight bars a quarter-circle turn is drawn with. */
const CURVE_SEGMENTS = 8;
/** How far curve bars run past each inner joint, so the curve has no gaps on its outside. */
const JOINT_OVERLAP = RAIL_WIDTH / 4;

/** A straight run of rail, from one point on a face to another. */
type Bar = [from: Vector3, to: Vector3];

/** Bare-minimum track graphics: thin dark bars, with turns drawn as quarter circles. */
export class TrackMeshes {
  readonly group = new Group();
  /** One unit long; each bar stretches it to its own length. */
  readonly #geometry = new BoxGeometry(RAIL_WIDTH, 1, RAIL_THICKNESS);
  readonly #material = new MeshBasicMaterial({ color: RAIL_COLOR });
  readonly #faces = new Map<FaceKey, Group>();

  /** Redraws only the faces whose track the edit changed. */
  apply({ tracks }: { tracks: readonly Pick<TrackEdit, "face" | "to">[] }): void {
    for (const { face, to } of tracks) this.#draw(face, to);
  }

  #draw(face: Face, piece: Piece | null): void {
    const key = faceKey(face);
    const old = this.#faces.get(key);
    if (old) this.group.remove(old);
    this.#faces.delete(key);
    if (!piece) return;
    const rails = new Group();
    const normal = new Vector3(...faceFrame(face.side).normal);
    for (const bar of barsOf(face, piece)) rails.add(this.#bar(bar, normal));
    this.#faces.set(key, rails);
    this.group.add(rails);
  }

  /** A bar lying flat on the face (facing `normal`) from one point to another. */
  #bar([from, to]: Bar, normal: Vector3): Mesh {
    const along = new Vector3().subVectors(to, from);
    const across = along.clone().normalize().cross(normal);
    const mesh = new Mesh(this.#geometry, this.#material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix
      .makeBasis(across, along, normal)
      .setPosition(new Vector3().addVectors(from, to).multiplyScalar(0.5));
    return mesh;
  }
}

/** The point just off a face's centre that its rails start from. */
function centreOf({ cell: [x, y, z], side }: Face): Vector3 {
  const normal = new Vector3(...faceFrame(side).normal);
  return new Vector3(x + 0.5, y + 0.5, z + 0.5).addScaledVector(normal, 0.5 + LIFT);
}

const directionOf = (face: Face, edge: Edge) => new Vector3(...edgeDirection(face.side, edge));

/** Each route of a piece as bars: a curve round a corner, else straight through the centre. */
const barsOf = (face: Face, piece: Piece): Bar[] =>
  routesOf(piece).flatMap((route) => routeBars(face, route));

function routeBars(face: Face, [from, to]: Route): Bar[] {
  const centre = centreOf(face);
  const a = directionOf(face, from);
  const b = to && directionOf(face, to);
  if (b && a.dot(b) === 0) return curve(centre, a, b);
  const arm = (d: Vector3): Bar => [centre, centre.clone().addScaledVector(d, 0.5)];
  return b ? [arm(a), arm(b)] : [arm(a)];
}

/**
 * A quarter circle from the middle of one edge to the middle of the next, centred on the
 * corner between them: radius half a cube.
 */
function curve(centre: Vector3, toA: Vector3, toB: Vector3): Bar[] {
  const corner = centre.clone().addScaledVector(toA, 0.5).addScaledVector(toB, 0.5);
  const pointAt = (step: number) => {
    const angle = (step / CURVE_SEGMENTS) * (Math.PI / 2);
    return corner
      .clone()
      .addScaledVector(toB, -0.5 * Math.cos(angle))
      .addScaledVector(toA, -0.5 * Math.sin(angle));
  };
  const bars: Bar[] = [];
  for (let i = 0; i < CURVE_SEGMENTS; i++) {
    const startOverlap = i > 0 ? JOINT_OVERLAP : 0;
    const endOverlap = i < CURVE_SEGMENTS - 1 ? JOINT_OVERLAP : 0;
    bars.push(stretch([pointAt(i), pointAt(i + 1)], startOverlap, endOverlap));
  }
  return bars;
}

/** Lengthens a bar by `before` at its start and `after` at its end. */
function stretch([from, to]: Bar, before: number, after: number): Bar {
  const along = new Vector3().subVectors(to, from).normalize();
  return [from.clone().addScaledVector(along, -before), to.clone().addScaledVector(along, after)];
}
