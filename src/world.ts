import { type Cell, type CellKey, cellKey, parseCellKey } from "./cell";

type Listener = () => void;

/**
 * The set of placed cubes. Any cell can hold a cube, so cubes left floating
 * after a removal below them stay where they are.
 */
export class World {
  readonly #cubes = new Set<CellKey>();
  readonly #listeners = new Set<Listener>();

  has(cell: Cell): boolean {
    return this.#cubes.has(cellKey(cell));
  }

  /** Returns false if the cell was already occupied. */
  add(cell: Cell): boolean {
    const key = cellKey(cell);
    if (this.#cubes.has(key)) return false;
    this.#cubes.add(key);
    this.#emit();
    return true;
  }

  /** Returns false if the cell was already empty. */
  remove(cell: Cell): boolean {
    if (!this.#cubes.delete(cellKey(cell))) return false;
    this.#emit();
    return true;
  }

  get size(): number {
    return this.#cubes.size;
  }

  *cells(): IterableIterator<Cell> {
    for (const key of this.#cubes) yield parseCellKey(key);
  }

  /** Calls `listener` after every change. Returns an unsubscribe function. */
  onChange(listener: Listener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #emit(): void {
    for (const listener of this.#listeners) listener();
  }
}
