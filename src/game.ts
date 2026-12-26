import type { Scene } from "three";
import { CubeMeshes } from "./cubes";
import { Highlight } from "./highlight";
import type { IsoCamera } from "./iso-camera";
import { type Button, resolveTarget } from "./picking";
import { pickHit } from "./raycast";
import type { ControlTarget } from "./controls";
import type { World } from "./world";

/** Connects input to the world and keeps the scene in step with it. */
export class Game implements ControlTarget {
  readonly cubes: CubeMeshes;
  readonly #highlight = new Highlight();
  #pointer: { x: number; y: number } | null = null;
  #removeMode = false;
  #panning = false;
  /** Set when the next frame needs rendering. */
  dirty = true;

  constructor(
    private readonly world: World,
    private readonly camera: IsoCamera,
    scene: Scene,
    private readonly canvas: HTMLCanvasElement,
  ) {
    this.cubes = new CubeMeshes((old, next) => {
      scene.remove(old);
      scene.add(next);
    });
    this.cubes.sync(world);
    scene.add(this.cubes.mesh, this.#highlight.group);
    world.onChange(() => {
      this.cubes.sync(world);
      this.refreshHover();
    });
  }

  pointerAt(px: number, py: number): void {
    this.#pointer = { x: px, y: py };
  }

  leave(): void {
    this.#pointer = null;
    this.refreshHover();
  }

  click(button: Button): void {
    const target = resolveTarget(this.#hit(), button);
    if (target?.kind === "place") this.world.add(target.cell);
    if (target?.kind === "remove") this.world.remove(target.cell);
  }

  setRemoveMode(on: boolean): void {
    if (this.#removeMode === on) return;
    this.#removeMode = on;
    if (!this.#panning) this.refreshHover();
  }

  setPanning(on: boolean): void {
    this.#panning = on;
    this.canvas.style.cursor = on ? "grabbing" : "";
  }

  /** The hover preview deliberately stays where it was until the next pointer gesture. */
  cameraMoved(): void {
    this.dirty = true;
  }

  #hit() {
    if (!this.#pointer) return null;
    return pickHit(this.camera.toNdc(this.#pointer.x, this.#pointer.y), this.camera, this.cubes);
  }

  refreshHover(): void {
    this.dirty = true;
    this.#highlight.show(resolveTarget(this.#hit(), this.#removeMode ? "right" : "left"));
  }
}
