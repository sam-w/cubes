import {
  BoxGeometry,
  DataTexture,
  InstancedMesh,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshLambertMaterial,
  RGBAFormat,
  SRGBColorSpace,
} from "three";
import type { Cell } from "./cell";
import { InstanceSlots } from "./instance-slots";
import type { Edit } from "./world";

const INITIAL_CAPACITY = 256;
const TEXTURE_SIZE = 64;
const BORDER_PX = 3;

/** White face with a darker border, so neighbouring cubes stay distinguishable. */
function createFaceTexture(): DataTexture {
  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  for (let i = 0; i < TEXTURE_SIZE * TEXTURE_SIZE; i++) {
    const x = i % TEXTURE_SIZE;
    const y = Math.floor(i / TEXTURE_SIZE);
    const edge = Math.min(x, y, TEXTURE_SIZE - 1 - x, TEXTURE_SIZE - 1 - y) < BORDER_PX;
    data.fill(edge ? 150 : 255, i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const texture = new DataTexture(data, TEXTURE_SIZE, TEXTURE_SIZE, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function castsShadows(mesh: InstancedMesh): void {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
}

/** Renders every cube in the world as instances of one mesh. */
export class CubeMeshes {
  readonly #geometry = new BoxGeometry(1, 1, 1);
  readonly #material = new MeshLambertMaterial({ color: "#e8b86b", map: createFaceTexture() });
  #mesh = new InstancedMesh(this.#geometry, this.#material, INITIAL_CAPACITY);
  readonly #slots = new InstanceSlots();
  readonly #matrix = new Matrix4();

  constructor(private readonly onMeshReplaced: (old: InstancedMesh, next: InstancedMesh) => void) {
    this.#mesh.count = 0;
    // Culling one mesh saves little, and would need an O(n) bounding sphere after every edit.
    this.#mesh.frustumCulled = false;
    castsShadows(this.#mesh);
  }

  get mesh(): InstancedMesh {
    return this.#mesh;
  }

  /** Applies an edit, touching only the instances it changed: O(edit size), not O(world size). */
  apply({ added, removed }: Edit): void {
    const dirty: number[] = [];
    for (const cell of removed) this.#removeInstance(cell, dirty);
    this.#ensureCapacity(this.#slots.count + added.length);
    for (const cell of added) this.#addInstance(cell, dirty);
    this.#mesh.count = this.#slots.count;
    this.#upload(dirty);
  }

  #removeInstance(cell: Cell, dirty: number[]): void {
    const removal = this.#slots.remove(cell);
    if (!removal?.moved) return;
    this.#place(removal.slot, removal.moved.cell);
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

  /** Uploads just the span of instances that changed. */
  #upload(dirty: number[]): void {
    if (dirty.length === 0) return;
    const first = dirty.reduce((a, b) => Math.min(a, b));
    const last = dirty.reduce((a, b) => Math.max(a, b));
    const attribute = this.#mesh.instanceMatrix;
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(first * 16, (last - first + 1) * 16);
    attribute.needsUpdate = true;
  }

  #ensureCapacity(needed: number): void {
    const capacity = this.#mesh.instanceMatrix.count;
    if (needed <= capacity) return;
    const old = this.#mesh;
    this.#mesh = new InstancedMesh(this.#geometry, this.#material, Math.max(needed, capacity * 2));
    this.#mesh.frustumCulled = false;
    castsShadows(this.#mesh);
    this.#mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    this.#mesh.count = old.count;
    this.onMeshReplaced(old, this.#mesh);
    old.dispose();
  }
}
