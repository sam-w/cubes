import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import type { Cell } from "./cell";
import { cellsAround } from "./occlusion";
import { type Face, type FaceKey, facesOf, faceKey } from "./track";
import { type TrackWorld, bendsOf } from "./track-connections";
import { type Bar, RAIL_THICKNESS, RAIL_WIDTH, railsOf } from "./track-geometry";
import type { Edit } from "./world";

const RAIL_COLOR = "#2b2118";

/** The cells whose track or slots can look different after `edit`. */
export function cellsTouchedBy({ added, removed, tracks }: Edit): Cell[] {
  const edited = [...added, ...removed, ...tracks.map(({ face }) => face.cell)];
  const cells = new Map<string, Cell>();
  for (const cell of edited.flatMap(cellsAround)) cells.set(cell.join(), cell);
  return [...cells.values()];
}

/**
 * Bare-minimum track graphics: thin dark bars. A face's rails depend on the track around it
 * (see track-geometry.ts), so an edit redraws every face near what it changed.
 */
export class TrackMeshes {
  readonly group = new Group();
  /** One unit long; each bar stretches it to its own length. */
  readonly #geometry = new BoxGeometry(RAIL_WIDTH, 1, RAIL_THICKNESS);
  readonly #material = new MeshBasicMaterial({ color: RAIL_COLOR });
  readonly #faces = new Map<FaceKey, Group>();

  constructor(private readonly world: TrackWorld) {}

  apply(edit: Edit): void {
    for (const cell of cellsTouchedBy(edit)) {
      for (const face of facesOf(cell)) this.#draw(face);
    }
  }

  #draw(face: Face): void {
    const key = faceKey(face);
    const old = this.#faces.get(key);
    if (old) this.group.remove(old);
    this.#faces.delete(key);
    const piece = this.world.trackAt(face);
    if (!piece) return;
    const rails = new Group();
    for (const bar of railsOf(face, piece, bendsOf(this.world, face))) rails.add(this.#bar(bar));
    this.#faces.set(key, rails);
    this.group.add(rails);
  }

  /** A bar from one point to another, its top facing its normal. */
  #bar({ from, to, normal }: Bar): Mesh {
    const start = new Vector3(...from);
    const end = new Vector3(...to);
    const up = new Vector3(...normal);
    const along = new Vector3().subVectors(end, start);
    const across = along.clone().normalize().cross(up);
    const mesh = new Mesh(this.#geometry, this.#material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.makeBasis(across, along, up).setPosition(start.add(end).multiplyScalar(0.5));
    return mesh;
  }
}
