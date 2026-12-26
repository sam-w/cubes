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
import type { World } from "./world";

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

/** Renders every cube in the world as instances of one mesh. */
export class CubeMeshes {
  readonly #geometry = new BoxGeometry(1, 1, 1);
  readonly #material = new MeshLambertMaterial({ color: "#e8b86b", map: createFaceTexture() });
  #mesh = new InstancedMesh(this.#geometry, this.#material, INITIAL_CAPACITY);
  /** Cell for each instance index, for mapping raycast hits back to the world. */
  #cells: Cell[] = [];

  constructor(private readonly onMeshReplaced: (old: InstancedMesh, next: InstancedMesh) => void) {
    this.#mesh.count = 0;
  }

  get mesh(): InstancedMesh {
    return this.#mesh;
  }

  cellAt(instanceId: number): Cell | undefined {
    return this.#cells[instanceId];
  }

  sync(world: World): void {
    this.#cells = [...world.cells()];
    this.#ensureCapacity(this.#cells.length);
    const matrix = new Matrix4();
    this.#cells.forEach(([x, y, z], i) => {
      this.#mesh.setMatrixAt(i, matrix.makeTranslation(x + 0.5, y + 0.5, z + 0.5));
    });
    this.#mesh.count = this.#cells.length;
    this.#mesh.instanceMatrix.needsUpdate = true;
    this.#mesh.computeBoundingSphere();
  }

  #ensureCapacity(needed: number): void {
    const capacity = this.#mesh.instanceMatrix.count;
    if (needed <= capacity) return;
    const old = this.#mesh;
    this.#mesh = new InstancedMesh(this.#geometry, this.#material, Math.max(needed, capacity * 2));
    this.onMeshReplaced(old, this.#mesh);
    old.dispose();
  }
}
