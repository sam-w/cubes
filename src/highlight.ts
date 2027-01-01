import {
  BoxGeometry,
  type BufferGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
} from "three";
import type { Cell } from "./cell";
import type { Target } from "./picking";
import { type Face, faceFrame } from "./surface";

const PLACE_COLOR = "#ffffff";
const REMOVE_COLOR = "#ff4d4d";
/** How far the face highlight sits off the face, above whatever the path theme draws. */
const FACE_LIFT = 0.02;

/**
 * Shows where a click would act. Building: a ghost cube to place, or a red cube to remove.
 * Linking: a ghost over the face whose links would change, or a red one over links to lift.
 */
export class Highlight {
  readonly group = new Group();
  readonly #fill = new MeshBasicMaterial({ transparent: true, depthWrite: false });
  readonly #edges = new LineBasicMaterial();
  readonly #cube = this.#outlined(new BoxGeometry(1.02, 1.02, 1.02));
  readonly #face = this.#outlined(new PlaneGeometry(1, 1));

  constructor() {
    this.#face.matrixAutoUpdate = false;
    this.group.add(this.#cube, this.#face);
    this.group.visible = false;
  }

  show(target: Target | null): void {
    this.group.visible = target !== null;
    if (!target) return;
    const onFace = "face" in target;
    this.#cube.visible = !onFace;
    this.#face.visible = onFace;
    if (onFace) this.#placeOnFace(target.face);
    else this.#cube.position.set(...centreOf(target.cell));
    const placing = target.kind === "place" || target.kind === "cycleLinks";
    const color = placing ? PLACE_COLOR : REMOVE_COLOR;
    this.#fill.color.set(color);
    this.#fill.opacity = placing ? 0.3 : 0.45;
    this.#edges.color.set(color);
  }

  /** Lays the flat highlight just off `face`, facing out of it. */
  #placeOnFace({ cell, side }: Face): void {
    const { normal, up, right } = faceFrame(side);
    const n = new Vector3(...normal);
    const position = new Vector3(...centreOf(cell)).addScaledVector(n, 0.5 + FACE_LIFT);
    const basis = new Matrix4().makeBasis(new Vector3(...right), new Vector3(...up), n);
    this.#face.matrix.copy(basis.setPosition(position));
  }

  /** A translucent shape with its edges drawn. */
  #outlined(geometry: BufferGeometry): Group {
    const group = new Group();
    group.add(
      new Mesh(geometry, this.#fill),
      new LineSegments(new EdgesGeometry(geometry), this.#edges),
    );
    return group;
  }
}

const centreOf = ([x, y, z]: Cell): [number, number, number] => [x + 0.5, y + 0.5, z + 0.5];
