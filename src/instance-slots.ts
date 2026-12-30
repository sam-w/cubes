import { type Cell, type CellKey, cellKey } from "./cell";

/** What changed in the slot layout when a cube was removed. */
export interface Removal {
  /** The slot the removed cube occupied. */
  slot: number;
  /** The cube moved from the last slot to fill the gap, if any. */
  moved?: { cell: Cell; from: number };
}

/**
 * Assigns each cube a slot in a packed array of mesh instances (0..count-1).
 * Removing swaps the last cube into the gap, so every edit touches at most two slots.
 */
export class InstanceSlots {
  readonly #slotByKey = new Map<CellKey, number>();
  /** The cube in each slot, in slot order. */
  readonly #cells: Cell[] = [];

  get count(): number {
    return this.#cells.length;
  }

  /** Every cube with its slot, for checking the layout. */
  entries(): [Cell, number][] {
    return this.#cells.map((cell) => [cell, this.#slotByKey.get(cellKey(cell)) ?? -1]);
  }

  slotOf(cell: Cell): number | undefined {
    return this.#slotByKey.get(cellKey(cell));
  }

  /** Gives a new cube the next slot. Returns null if it already has one. */
  add(cell: Cell): number | null {
    const key = cellKey(cell);
    if (this.#slotByKey.has(key)) return null;
    const slot = this.#cells.length;
    this.#cells.push(cell);
    this.#slotByKey.set(key, slot);
    return slot;
  }

  /** Frees a cube's slot, moving the last cube into it. Returns null if the cube had no slot. */
  remove(cell: Cell): Removal | null {
    const key = cellKey(cell);
    const slot = this.#slotByKey.get(key);
    if (slot === undefined) return null;
    this.#slotByKey.delete(key);
    const last = this.#cells.pop()!;
    const from = this.#cells.length;
    if (from === slot) return { slot };
    this.#cells[slot] = last;
    this.#slotByKey.set(cellKey(last), slot);
    return { slot, moved: { cell: last, from } };
  }
}
