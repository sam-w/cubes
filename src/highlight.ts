import {
  BoxGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
} from "three";
import type { Target } from "./picking";

const PLACE_COLOR = "#ffffff";
const REMOVE_COLOR = "#ff4d4d";

/**
 * Shows where a click would act: a ghost cube to place or lay track on, or a red cube to
 * remove or lift track from.
 */
export class Highlight {
  readonly group = new Group();
  readonly #fill = new MeshBasicMaterial({ transparent: true, depthWrite: false });
  readonly #edges = new LineBasicMaterial();

  constructor() {
    const box = new BoxGeometry(1.02, 1.02, 1.02);
    this.group.add(
      new Mesh(box, this.#fill),
      new LineSegments(new EdgesGeometry(box), this.#edges),
    );
    this.group.visible = false;
  }

  show(target: Target | null): void {
    this.group.visible = target !== null;
    if (!target) return;
    const [x, y, z] = "cell" in target ? target.cell : target.face.cell;
    this.group.position.set(x + 0.5, y + 0.5, z + 0.5);
    const placing = target.kind === "place" || target.kind === "layTrack";
    const color = placing ? PLACE_COLOR : REMOVE_COLOR;
    this.#fill.color.set(color);
    this.#fill.opacity = placing ? 0.3 : 0.45;
    this.#edges.color.set(color);
  }
}
