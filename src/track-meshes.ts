import { BoxGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from "three";
import {
  type Face,
  type FaceKey,
  type Piece,
  armsOf,
  edgeDirection,
  faceFrame,
  faceKey,
} from "./track";
import type { TrackEdit } from "./world";

const RAIL_COLOR = "#2b2118";
/** A rail arm runs from the face centre to one edge: half a cube long. */
const ARM_LENGTH = 0.5;
const ARM_WIDTH = 0.1;
const ARM_THICKNESS = 0.02;
/** How far rails sit off the face, so they don't flicker into it. */
const LIFT = 0.01;

/** Bare-minimum track graphics: one thin dark bar per arm of each piece. */
export class TrackMeshes {
  readonly group = new Group();
  readonly #geometry = new BoxGeometry(ARM_WIDTH, ARM_LENGTH, ARM_THICKNESS);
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
    const arms = new Group();
    for (const edge of armsOf(piece)) arms.add(this.#arm(face, edgeDirection(face.side, edge)));
    this.#faces.set(key, arms);
    this.group.add(arms);
  }

  /** A bar lying on the face, pointing from its centre along `direction`. */
  #arm({ cell: [x, y, z], side }: Face, direction: readonly number[]): Mesh {
    const n = new Vector3(...faceFrame(side).normal);
    const along = new Vector3(...direction);
    const across = new Vector3().crossVectors(along, n);
    const centre = new Vector3(x + 0.5, y + 0.5, z + 0.5)
      .addScaledVector(n, 0.5 + LIFT)
      .addScaledVector(along, ARM_LENGTH / 2);
    const mesh = new Mesh(this.#geometry, this.#material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(new Matrix4().makeBasis(across, along, n).setPosition(centre));
    return mesh;
  }
}
