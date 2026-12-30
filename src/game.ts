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
  onStatus: (status: GameStatus) => void;
}

/** Connects input to the world and keeps the scene in step with it. */
export class Game implements ControlTarget {
  readonly cubes: CubeMeshes;
  readonly #highlight = new Highlight();
  readonly #world: World;
  readonly #editor: Editor;
  readonly #camera: IsoCamera;
  #pointer: { x: number; y: number } | null = null;
  #hoverTarget: Target | null = null;
  /** The button the preview currently shows the action of. */
  #previewButton: Button = "left";
  /** Set when the next frame needs rendering. */
  dirty = true;

  constructor({ world, editor, camera, scene, onStatus }: GameOptions) {
    this.#world = world;
    this.#editor = editor;
    this.#camera = camera;
    this.cubes = new CubeMeshes(world, (old, next) => {
      scene.remove(old);
      scene.add(next);
    });
    this.cubes.apply({ added: [...world.cells()], removed: [] });
    scene.add(this.cubes.mesh, this.#highlight.group);
    world.onChange((edit) => {
      this.cubes.apply(edit);
      this.preview(this.#previewButton);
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
    this.preview(this.#previewButton);
  }

  /** Does what the preview shows for `button`, refreshed first so the two always agree. */
  click(button: Button): void {
    this.preview(button);
    const target = this.#hoverTarget;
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

  /** The hover preview deliberately stays where it was until the next pointer gesture. */
  cameraMoved(): void {
    this.dirty = true;
  }

  /** What the hover preview currently shows: what a click would do. */
  get hoverTarget(): Target | null {
    return this.#hoverTarget;
  }

  /** Shows what a `button` click at the pointer would do. */
  preview(button: Button): void {
    this.dirty = true;
    this.#previewButton = button;
    this.#hoverTarget = resolveTarget(this.#hit(), button);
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
