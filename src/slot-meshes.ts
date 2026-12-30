import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import type { Cell } from "./cell";
import { type Side, normalOf } from "./track";
import { BEND_RUN } from "./track-geometry";
import { SLOT_WIDTH, slotsOf } from "./track-slots";
import type { TrackWorld } from "./track-connections";
import { cellsTouchedBy } from "./track-meshes";
import type { Edit } from "./world";

/** A shade of the cube colour, as if in the shadow of the cut. */
const SLOT_COLOR = "#a8783a";
const FLOOR_SEGMENTS = 8;

/**
 * The insides of the slots track cuts into cube edges (see track-slots.ts): a curved floor
 * under the rail and a wall either side. The cube shader leaves the slot out of the faces.
 *
 * Each slot is drawn in its own frame: x and y along the two faces' normals, measured from
 * the axis of the floor's curve, and z along the edge.
 */
export class SlotMeshes {
  readonly group = new Group();
  readonly #material = new MeshLambertMaterial({ color: SLOT_COLOR, side: DoubleSide });
  readonly #floor = floorGeometry();
  readonly #wall = wallGeometry();
  readonly #cells = new Map<string, Group>();

  constructor(private readonly world: TrackWorld & { has(cell: Cell): boolean }) {}

  apply(edit: Edit): void {
    for (const cell of cellsTouchedBy(edit)) this.#draw(cell);
  }

  #draw(cell: Cell): void {
    const key = cell.join();
    const old = this.#cells.get(key);
    if (old) this.group.remove(old);
    this.#cells.delete(key);
    if (!this.world.has(cell)) return;
    const slots = slotsOf(this.world, cell);
    if (slots.length === 0) return;
    const group = new Group();
    for (const sides of slots) group.add(...this.#slot(cell, sides));
    this.#cells.set(key, group);
    this.group.add(group);
  }

  #slot([x, y, z]: Cell, [a, b]: [Side, Side]): Mesh[] {
    const na = new Vector3(...normalOf(a));
    const nb = new Vector3(...normalOf(b));
    const axis = new Vector3().crossVectors(na, nb);
    const origin = new Vector3(x + 0.5, y + 0.5, z + 0.5)
      .addScaledVector(na, 0.5 - BEND_RUN)
      .addScaledVector(nb, 0.5 - BEND_RUN);
    const frame = new Matrix4().makeBasis(na, nb, axis).setPosition(origin);
    const at = (geometry: BufferGeometry, offset: number) => {
      const mesh = new Mesh(geometry, this.#material);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(frame).multiply(new Matrix4().makeTranslation(0, 0, offset));
      return mesh;
    };
    return [at(this.#floor, 0), at(this.#wall, -SLOT_WIDTH / 2), at(this.#wall, SLOT_WIDTH / 2)];
  }
}

/** The quarter-cylinder floor the rail runs along, SLOT_WIDTH wide. */
function floorGeometry(): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= FLOOR_SEGMENTS; i++) {
    const angle = (i / FLOOR_SEGMENTS) * (Math.PI / 2);
    const [px, py] = [BEND_RUN * Math.cos(angle), BEND_RUN * Math.sin(angle)];
    positions.push(px, py, -SLOT_WIDTH / 2, px, py, SLOT_WIDTH / 2);
    if (i > 0) indices.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A side wall: the corner of the cube that the floor's curve cuts away. */
function wallGeometry(): ShapeGeometry {
  const shape = new Shape()
    .moveTo(BEND_RUN, 0)
    .lineTo(BEND_RUN, BEND_RUN)
    .lineTo(0, BEND_RUN)
    .absarc(0, 0, BEND_RUN, Math.PI / 2, 0, true);
  return new ShapeGeometry(shape, FLOOR_SEGMENTS);
}
