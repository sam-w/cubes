import type { Object3D, Scene } from "three";
import type { ControlTarget } from "./controls";
import { CubeMeshes } from "./cubes";
import { Highlight } from "./highlight";
import type { Editor } from "./history";
import type { Command } from "./input";
import type { IsoCamera } from "./iso-camera";
import { type Button, type Mode, type Target, resolveTarget } from "./picking";
import { pickHit } from "./raycast";
import type { PathTheme } from "./themes/theme";
import type { World } from "./world";

/** What the control panel needs to know to enable or disable its buttons. */
export interface GameStatus {
  canUndo: boolean;
  canRedo: boolean;
  hasCubes: boolean;
  hasLinks: boolean;
  /** True while clicks link face edges instead of building cubes. */
  linking: boolean;
}

export interface GameOptions {
  world: World;
  editor: Editor;
  camera: IsoCamera;
  scene: Scene;
  /** How paths look. */
  theme: PathTheme;
  /** Asks for the next frame to be drawn. */
  requestRender: () => void;
}

/** Connects input to the world and keeps the scene in step with it. */
export class Game implements ControlTarget {
  readonly cubes: CubeMeshes;
  #mode: Mode = "build";
  readonly #statusListeners = new Set<() => void>();
  readonly #highlight = new Highlight();
  readonly #world: World;
  readonly #editor: Editor;
  readonly #camera: IsoCamera;
  #pointer: { x: number; y: number } | null = null;
  #hoverTarget: Target | null = null;
  /** The button the preview currently shows the action of. */
  #previewButton: Button = "left";
  readonly #requestRender: () => void;

  constructor({ world, editor, camera, scene, theme, requestRender }: GameOptions) {
    this.#requestRender = requestRender;
    this.#world = world;
    this.#editor = editor;
    this.#camera = camera;
    const replaceMesh = (old: Object3D, next: Object3D) => scene.remove(old).add(next);
    this.cubes = new CubeMeshes(world, replaceMesh, theme.cubeStyle);
    const loaded = { added: [...world.cells()], removed: [], links: [] };
    this.cubes.apply(loaded);
    theme.apply(loaded);
    scene.add(this.cubes.mesh, theme.object, this.#highlight.group);
    world.onChange((edit) => {
      this.cubes.apply(edit);
      theme.apply(edit);
      this.preview(this.#previewButton);
    });
  }

  /** Calls `listener` with the status now and after every edit, undo, redo or tool change. */
  onStatusChange(listener: (status: GameStatus) => void): void {
    const report = () => listener(this.#status());
    this.#editor.onChange(report);
    this.#statusListeners.add(report);
    report();
  }

  get mode(): Mode {
    return this.#mode;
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
    if (target?.kind === "cycleLinks") this.#editor.cycleLinks(target.face);
    if (target?.kind === "unlink") this.#editor.unlink(target.face);
  }

  command(command: Command): void {
    const actions: Record<Command, () => void> = {
      undo: () => this.#editor.undo(),
      redo: () => this.#editor.redo(),
      clear: () => (this.#mode === "link" ? this.#editor.unlinkAll() : this.#editor.clear()),
      rotateLeft: () => this.#camera.rotate(1, this.#pivot()),
      rotateRight: () => this.#camera.rotate(-1, this.#pivot()),
      flipUp: () => this.#camera.flip(1, this.#pivot()),
      flipDown: () => this.#camera.flip(-1, this.#pivot()),
      toggleLinkTool: () => this.#toggleLinkTool(),
    };
    actions[command]();
  }

  /** What the hover preview currently shows: what a click would do. */
  get hoverTarget(): Target | null {
    return this.#hoverTarget;
  }

  /** Shows what a `button` click at the pointer would do. */
  preview(button: Button): void {
    this.#requestRender();
    this.#previewButton = button;
    this.#hoverTarget = resolveTarget(this.#hit(), button, this.#mode, this.#world);
    this.#highlight.show(this.#hoverTarget);
  }

  /** Rotations turn the world about the middle of its cubes, or the screen centre if none. */
  #pivot() {
    return this.#world.centreOfVolume ?? undefined;
  }

  #toggleLinkTool(): void {
    this.#mode = this.#mode === "link" ? "build" : "link";
    this.preview(this.#previewButton);
    for (const report of this.#statusListeners) report();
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
      hasLinks: this.#world.linkedFaceCount > 0,
      linking: this.#mode === "link",
    };
  }
}
