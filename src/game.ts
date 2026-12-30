import type { Scene } from "three";
import type { ControlTarget } from "./controls";
import { CubeMeshes } from "./cubes";
import { Highlight } from "./highlight";
import type { Editor } from "./history";
import type { Command } from "./input";
import type { IsoCamera } from "./iso-camera";
import { type Button, type Mode, type Target, resolveTarget } from "./picking";
import { pickHit } from "./raycast";
import { SlotMeshes } from "./slot-meshes";
import { TrackMeshes } from "./track-meshes";
import type { World } from "./world";

/** What the control panel needs to know to enable or disable its buttons. */
export interface GameStatus {
  canUndo: boolean;
  canRedo: boolean;
  hasCubes: boolean;
  hasTrack: boolean;
  /** True while clicks lay track instead of building cubes. */
  trackMode: boolean;
}

export interface GameOptions {
  world: World;
  editor: Editor;
  camera: IsoCamera;
  scene: Scene;
  /** Asks for the next frame to be drawn. */
  requestRender: () => void;
}

/** Connects input to the world and keeps the scene in step with it. */
export class Game implements ControlTarget {
  readonly cubes: CubeMeshes;
  readonly #tracks: TrackMeshes;
  readonly #trackSlots: SlotMeshes;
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

  constructor({ world, editor, camera, scene, requestRender }: GameOptions) {
    this.#requestRender = requestRender;
    this.#world = world;
    this.#editor = editor;
    this.#camera = camera;
    this.cubes = new CubeMeshes(world, (old, next) => {
      scene.remove(old);
      scene.add(next);
    });
    this.#tracks = new TrackMeshes(world);
    this.#trackSlots = new SlotMeshes(world);
    const loaded = { added: [...world.cells()], removed: [], tracks: [] };
    this.cubes.apply(loaded);
    this.#tracks.apply(loaded);
    this.#trackSlots.apply(loaded);
    scene.add(this.cubes.mesh, this.#tracks.group, this.#trackSlots.group, this.#highlight.group);
    world.onChange((edit) => {
      this.cubes.apply(edit);
      this.#tracks.apply(edit);
      this.#trackSlots.apply(edit);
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
    if (target?.kind === "layTrack") this.#editor.cycleTrack(target.face);
    if (target?.kind === "liftTrack") this.#editor.liftTrack(target.face);
  }

  command(command: Command): void {
    const actions: Record<Command, () => void> = {
      undo: () => this.#editor.undo(),
      redo: () => this.#editor.redo(),
      clear: () => (this.#mode === "track" ? this.#editor.clearTrack() : this.#editor.clear()),
      rotateLeft: () => this.#camera.rotate(1),
      rotateRight: () => this.#camera.rotate(-1),
      toggleTrack: () => this.#toggleTrack(),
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

  #toggleTrack(): void {
    this.#mode = this.#mode === "track" ? "build" : "track";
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
      hasTrack: this.#world.trackCount > 0,
      trackMode: this.#mode === "track",
    };
  }
}
