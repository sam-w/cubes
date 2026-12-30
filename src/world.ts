import { type Cell, type CellKey, cellKey, parseCellKey } from "./cell";

/** Cells to add and remove in one change. */
export interface Changes {
  add?: readonly Cell[];
  remove?: readonly Cell[];
}

/** What a change actually did, with no-ops (adding to full cells, removing empty ones) left out. */
export interface Edit {
  added: Cell[];
  removed: Cell[];
}

/**
 * The set of placed cubes. Any cell can hold a cube, so cubes left floating
 * after a removal below them stay where they are.
 */
export class World {
  readonly #cubes = new Set<CellKey>();
  readonly #listeners = new Set<(edit: Edit) => void>();

  has(cell: Cell): boolean {
    return this.#cubes.has(cellKey(cell));
  }

  /** Returns false if the cell was already occupied. */
  add(cell: Cell): boolean {
    return this.apply({ add: [cell] }).added.length > 0;
  }

  /** Returns false if the cell was already empty. */
  remove(cell: Cell): boolean {
    return this.apply({ remove: [cell] }).removed.length > 0;
  }

  /** Applies removals then additions as one change, notifying listeners at most once. */
  apply({ add = [], remove = [] }: Changes): Edit {
    const removed = remove.filter((cell) => this.#cubes.delete(cellKey(cell)));
    const added = add.filter((cell) => this.#addKey(cellKey(cell)));
    const edit = { added, removed };
    if (removed.length > 0 || added.length > 0) this.#emit(edit);
    return edit;
  }

  #addKey(key: CellKey): boolean {
    if (this.#cubes.has(key)) return false;
    this.#cubes.add(key);
    return true;
  }

  get size(): number {
    return this.#cubes.size;
  }

  *cells(): IterableIterator<Cell> {
    for (const key of this.#cubes) yield parseCellKey(key);
  }

  /** Calls `listener` after every change. Returns an unsubscribe function. */
  onChange(listener: (edit: Edit) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #emit(edit: Edit): void {
    for (const listener of this.#listeners) listener(edit);
  }
}
