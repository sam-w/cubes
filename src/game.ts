import type { Scene } from "three";
import type { ControlTarget } from "./controls";
import { CubeMeshes } from "./cubes";
import { Highlight } from "./highlight";
import type { Editor } from "./history";
import type { Command } from "./input";
import type { IsoCamera } from "./iso-camera";
import { type Button, type Target, resolveTarget } from "./picking";
import { pickHit } from "./raycast";
import type { World } from "./world";

/** What the control panel needs to know to enable or disable its buttons. */
export interface GameStatus {
  canUndo: boolean;
  canRedo: boolean;
  hasCubes: boolean;
}

export interface GameOptions {
  world: World;
  editor: Editor;
  camera: IsoCamera;
  scene: Scene;
  canvas: HTMLCanvasElement;
  onStatus: (status: GameStatus) => void;
}

/** Connects input to the world and keeps the scene in step with it. */
export class Game implements ControlTarget {
  readonly cubes: CubeMeshes;
  readonly #highlight = new Highlight();
  readonly #world: World;
  readonly #editor: Editor;
  readonly #camera: IsoCamera;
  readonly #canvas: HTMLCanvasElement;
  #pointer: { x: number; y: number } | null = null;
  #hoverTarget: Target | null = null;
  #removeMode = false;
  #panning = false;
  /** Set when the next frame needs rendering. */
  dirty = true;

  constructor({ world, editor, camera, scene, canvas, onStatus }: GameOptions) {
    this.#world = world;
    this.#editor = editor;
    this.#camera = camera;
    this.#canvas = canvas;
    this.cubes = new CubeMeshes(world, (old, next) => {
      scene.remove(old);
      scene.add(next);
    });
    this.cubes.apply({ added: [...world.cells()], removed: [] });
    scene.add(this.cubes.mesh, this.#highlight.group);
    world.onChange((edit) => {
      this.cubes.apply(edit);
      this.refreshHover();
    });
    const reportStatus = () => onStatus(this.#status());
    editor.onChange(reportStatus);
    reportStatus();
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
    if (target?.kind === "place") this.#editor.place(target.cell);
    if (target?.kind === "remove") this.#editor.remove(target.cell);
  }

  command(command: Command): void {
    const actions: Record<Command, () => void> = {
      undo: () => this.#editor.undo(),
      redo: () => this.#editor.redo(),
      clear: () => this.#editor.clear(),
      rotateLeft: () => this.#rotate(1),
      rotateRight: () => this.#rotate(-1),
    };
    actions[command]();
  }

  setRemoveMode(on: boolean): void {
    if (this.#removeMode === on) return;
    this.#removeMode = on;
    if (!this.#panning) this.refreshHover();
  }

  setPanning(on: boolean): void {
    this.#panning = on;
    this.#canvas.style.cursor = on ? "grabbing" : "";
  }

  /** The hover preview deliberately stays where it was until the next pointer gesture. */
  cameraMoved(): void {
    this.dirty = true;
  }

  /** What the hover preview currently shows: what a click would do. */
  get hoverTarget(): Target | null {
    return this.#hoverTarget;
  }

  refreshHover(): void {
    this.dirty = true;
    this.#hoverTarget = resolveTarget(this.#hit(), this.#removeMode ? "right" : "left");
    this.#highlight.show(this.#hoverTarget);
  }

  #rotate(quarterTurns: number): void {
    this.#camera.rotate(quarterTurns);
    this.cameraMoved();
  }

  #hit() {
    if (!this.#pointer) return null;
    const ndc = this.#camera.toNdc(this.#pointer.x, this.#pointer.y);
    return pickHit(ndc, this.#camera, this.#world);
  }

  #status(): GameStatus {
    return {
      canUndo: this.#editor.canUndo,
      canRedo: this.#editor.canRedo,
      hasCubes: this.#world.size > 0,
    };
  }
}
