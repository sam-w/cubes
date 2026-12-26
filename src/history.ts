import type { Cell } from "./cell";
import type { Edit, World } from "./world";

type Listener = () => void;

/** Oldest edits are dropped past this many, to bound memory. */
const MAX_UNDO = 500;

const undoChanges = ({ added, removed }: Edit) => ({ add: removed, remove: added });
const redoChanges = ({ added, removed }: Edit) => ({ add: added, remove: removed });
const isNoOp = ({ added, removed }: Edit) => added.length === 0 && removed.length === 0;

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

  /** Removes every cube as a single undoable edit. */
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
