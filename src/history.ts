import type { Cell } from "./cell";
import { type Face, nextPiece } from "./track";
import { firstPieceFor } from "./track-connections";
import type { Edit, World } from "./world";

type Listener = () => void;

/** Oldest edits are dropped past this many, to bound memory. */
const MAX_UNDO = 500;

const undoChanges = ({ added, removed, tracks }: Edit) => ({
  add: removed,
  remove: added,
  tracks: tracks.map(({ face, from }) => ({ face, piece: from })),
});
const redoChanges = ({ added, removed, tracks }: Edit) => ({
  add: added,
  remove: removed,
  tracks: tracks.map(({ face, to }) => ({ face, piece: to })),
});
const isNoOp = ({ added, removed, tracks }: Edit) =>
  added.length === 0 && removed.length === 0 && tracks.length === 0;

/** Makes every change to the world undoable. All player edits should go through here. */
export class Editor {
  readonly #undo: Edit[] = [];
  readonly #redo: Edit[] = [];
  readonly #listeners = new Set<Listener>();

  constructor(private readonly world: World) {}

  get canUndo(): boolean {
    return this.#undo.length > 0;
  }

  get canRedo(): boolean {
    return this.#redo.length > 0;
  }

  place(cell: Cell): void {
    this.#record(this.world.apply({ add: [cell] }));
  }

  remove(cell: Cell): void {
    this.#record(this.world.apply({ remove: [cell] }));
  }

  /**
   * Swaps the track on a face for the next piece in the click cycle. On an empty face the
   * first piece joins up any track that runs to its edges.
   */
  cycleTrack(face: Face): void {
    const current = this.world.trackAt(face);
    const piece = current ? (nextPiece(current) ?? null) : firstPieceFor(this.world, face);
    this.#record(this.world.apply({ tracks: [{ face, piece }] }));
  }

  /** Takes the track off a face. */
  liftTrack(face: Face): void {
    this.#record(this.world.apply({ tracks: [{ face, piece: null }] }));
  }

  /** Takes all track off every face, leaving the cubes, as a single undoable edit. */
  clearTrack(): void {
    const tracks = [...this.world.tracks()].map(([face]) => ({ face, piece: null }));
    this.#record(this.world.apply({ tracks }));
  }

  /** Removes every cube, and the track on them, as a single undoable edit. */
  clear(): void {
    this.#record(this.world.apply({ remove: [...this.world.cells()] }));
  }

  undo(): void {
    const edit = this.#undo.pop();
    if (!edit) return;
    this.world.apply(undoChanges(edit));
    this.#redo.push(edit);
    this.#emit();
  }

  redo(): void {
    const edit = this.#redo.pop();
    if (!edit) return;
    this.world.apply(redoChanges(edit));
    this.#undo.push(edit);
    this.#emit();
  }

  /** Calls `listener` after every edit, undo or redo. Returns an unsubscribe function. */
  onChange(listener: Listener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #record(edit: Edit): void {
    if (isNoOp(edit)) return;
    this.#undo.push(edit);
    if (this.#undo.length > MAX_UNDO) this.#undo.shift();
    this.#redo.length = 0;
    this.#emit();
  }

  #emit(): void {
    for (const listener of this.#listeners) listener();
  }
}
