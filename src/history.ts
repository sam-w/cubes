import type { Cell } from "./cell";
import { nextLinks } from "./links";
import { firstLinksFor } from "./paths";
import type { Face } from "./surface";
import type { Edit, World } from "./world";

type Listener = () => void;

/** Oldest edits are dropped past this many, to bound memory. */
const MAX_UNDO = 500;

const undoChanges = ({ added, removed, links }: Edit) => ({
  add: removed,
  remove: added,
  links: links.map(({ face, from }) => ({ face, links: from })),
});
const redoChanges = ({ added, removed, links }: Edit) => ({
  add: added,
  remove: removed,
  links: links.map(({ face, to }) => ({ face, links: to })),
});
const isNoOp = ({ added, removed, links }: Edit) =>
  added.length === 0 && removed.length === 0 && links.length === 0;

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
   * Swaps the links on a face for the next in the click cycle. On an empty face the first
   * links join up any loose ends around it.
   */
  cycleLinks(face: Face): void {
    const current = this.world.linksAt(face);
    const links = current ? nextLinks(current) : firstLinksFor(this.world, face);
    this.#record(this.world.apply({ links: [{ face, links }] }));
  }

  /** Takes the links off a face. */
  unlink(face: Face): void {
    this.#record(this.world.apply({ links: [{ face, links: null }] }));
  }

  /** Takes the links off every face, leaving the cubes, as a single undoable edit. */
  unlinkAll(): void {
    const links = [...this.world.linkedFaces()].map(([face]) => ({ face, links: null }));
    this.#record(this.world.apply({ links }));
  }

  /** Removes every cube, and the links on them, as a single undoable edit. */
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
