import {
  BoxGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  IntType,
  type Material,
  Matrix4,
} from "three";
import type { Cell } from "./cell";
import { createCubeCasterMaterial } from "./cube-caster";
import { OCCLUSION_ATTRIBUTE, createCubeMaterial } from "./cube-material";
import { InstanceSlots } from "./instance-slots";
import { cellsAround, occlusionMask } from "./occlusion";
import type { Edit, World } from "./world";

const INITIAL_CAPACITY = 256;

/** A mesh for `capacity` cubes. Its occlusion masks live on the shared geometry. */
function createMesh(
  geometry: BoxGeometry,
  material: Material,
  casterMaterial: Material,
  capacity: number,
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, capacity);
  // Culling one mesh saves little, and would need an O(n) bounding sphere after every edit.
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.customDepthMaterial = casterMaterial;
  return mesh;
}

/** A per-instance ambient occlusion mask attribute for `capacity` cubes. */
function createOcclusion(capacity: number): InstancedBufferAttribute {
  const attribute = new InstancedBufferAttribute(new Uint32Array(capacity), 1);
  attribute.gpuType = IntType;
  return attribute;
}

/** Marks just the span of instances that changed for upload. */
function markDirty(attribute: InstancedBufferAttribute, dirty: number[]): void {
  const first = dirty.reduce((a, b) => Math.min(a, b));
  const last = dirty.reduce((a, b) => Math.max(a, b));
  const size = attribute.itemSize;
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(first * size, (last - first + 1) * size);
  attribute.needsUpdate = true;
}

/** Renders every cube in the world as instances of one mesh. */
export class CubeMeshes {
  readonly #geometry = new BoxGeometry(1, 1, 1);
  readonly #material = createCubeMaterial();
  /** Draws the cubes into the shadow map; see soft-shadows.ts. */
  readonly #casterMaterial = createCubeCasterMaterial();
  #mesh = createMesh(this.#geometry, this.#material, this.#casterMaterial, INITIAL_CAPACITY);
  #occlusion = createOcclusion(INITIAL_CAPACITY);
  readonly #slots = new InstanceSlots();
  readonly #matrix = new Matrix4();

  constructor(
    private readonly world: World,
    private readonly onMeshReplaced: (old: InstancedMesh, next: InstancedMesh) => void,
  ) {
    this.#mesh.count = 0;
    this.#geometry.setAttribute(OCCLUSION_ATTRIBUTE, this.#occlusion);
  }

  get mesh(): InstancedMesh {
    return this.#mesh;
  }

  /** Applies an edit, touching only the instances it changed: O(edit size), not O(world size). */
  apply({ added, removed }: Pick<Edit, "added" | "removed">): void {
    const dirty: number[] = [];
    for (const cell of removed) this.#removeInstance(cell, dirty);
    this.#ensureCapacity(this.#slots.count + added.length);
    for (const cell of added) this.#addInstance(cell, dirty);
    this.#refreshOcclusionAround([...added, ...removed], dirty);
    this.#mesh.count = this.#slots.count;
    if (dirty.length === 0) return;
    markDirty(this.#mesh.instanceMatrix, dirty);
    markDirty(this.#occlusion, dirty);
  }

  #removeInstance(cell: Cell, dirty: number[]): void {
    const removal = this.#slots.remove(cell);
    if (!removal?.moved) return;
    this.#place(removal.slot, removal.moved.cell);
    this.#occlusion.setX(removal.slot, this.#occlusion.getX(removal.moved.from));
    dirty.push(removal.slot);
  }

  #addInstance(cell: Cell, dirty: number[]): void {
    const slot = this.#slots.add(cell);
    if (slot === null) return;
    this.#place(slot, cell);
    dirty.push(slot);
  }

  #place(slot: number, [x, y, z]: Cell): void {
    this.#mesh.setMatrixAt(slot, this.#matrix.makeTranslation(x + 0.5, y + 0.5, z + 0.5));
  }

  /** A cube's shading depends on the cubes around it, so an edit reshades its neighbourhood. */
  #refreshOcclusionAround(edited: Cell[], dirty: number[]): void {
    const reshaded = new Set<number>();
    for (const cell of edited.flatMap(cellsAround)) {
      const slot = this.#slots.slotOf(cell);
      if (slot === undefined || reshaded.has(slot)) continue;
      reshaded.add(slot);
      this.#occlusion.setX(slot, occlusionMask(this.world, cell));
      dirty.push(slot);
    }
  }

  #ensureCapacity(needed: number): void {
    const capacity = this.#mesh.instanceMatrix.count;
    if (needed <= capacity) return;
    const old = this.#mesh;
    const size = Math.max(needed, capacity * 2);
    this.#mesh = createMesh(this.#geometry, this.#material, this.#casterMaterial, size);
    this.#mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    this.#mesh.count = old.count;
    const occlusion = createOcclusion(size);
    occlusion.array.set(this.#occlusion.array);
    this.#occlusion = occlusion;
    this.#geometry.setAttribute(OCCLUSION_ATTRIBUTE, occlusion);
    this.onMeshReplaced(old, this.#mesh);
    old.dispose();
  }
}
