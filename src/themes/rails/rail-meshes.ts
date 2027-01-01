import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from "three";
import { type LinkWorld, cellsAffectedBy, joinsOf } from "../../paths";
import { type Face, type FaceKey, facesOf, faceKey } from "../../surface";
import type { Edit } from "../../world";
import { type Bar, RAIL_THICKNESS, RAIL_WIDTH, railsOf } from "./rails";

const RAIL_COLOR = "#2b2118";

/**
 * Bare-minimum rails: thin dark bars. A face's rails depend on how its path joins the faces
 * around it (see rails.ts), so an edit redraws every face near what it changed.
 */
export class RailMeshes {
  readonly group = new Group();
  /** One unit long; each bar stretches it to its own length. */
  readonly #geometry = new BoxGeometry(RAIL_WIDTH, 1, RAIL_THICKNESS);
  readonly #material = new MeshBasicMaterial({ color: RAIL_COLOR });
  readonly #faces = new Map<FaceKey, Group>();

  constructor(private readonly world: LinkWorld) {}

  apply(edit: Edit): void {
    for (const cell of cellsAffectedBy(edit)) {
      for (const face of facesOf(cell)) this.#draw(face);
    }
  }

  #draw(face: Face): void {
    const key = faceKey(face);
    const old = this.#faces.get(key);
    if (old) this.group.remove(old);
    this.#faces.delete(key);
    const links = this.world.linksAt(face);
    if (!links) return;
    const rails = new Group();
    for (const bar of railsOf(face, links, joinsOf(this.world, face))) rails.add(this.#bar(bar));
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
