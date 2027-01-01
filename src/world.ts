import { type Cell, type CellKey, cellKey, parseCellKey } from "./cell";
import type { Links } from "./links";
import type { Vec3 } from "./picking";
import {
  type Face,
  type FaceKey,
  cellBeyond,
  faceKey,
  facesCoveredBy,
  facesOf,
  parseFaceKey,
} from "./surface";

/** The links wanted on a face; null unlinks it. */
export interface LinkChange {
  face: Face;
  links: Links | null;
}

/** What happened to the links on one face. */
export interface LinkEdit {
  face: Face;
  from: Links | null;
  to: Links | null;
}

/** Cells to add and remove, and links to set, in one change. */
export interface Changes {
  add?: readonly Cell[];
  remove?: readonly Cell[];
  links?: readonly LinkChange[];
}

/**
 * What a change actually did, with no-ops left out: adding to full or blocked cells,
 * removing empty ones, and links that can't go where they were asked to.
 */
export interface Edit {
  added: Cell[];
  removed: Cell[];
  links: LinkEdit[];
}

/**
 * The set of placed cubes and the links on their faces. Any cell can hold a cube, so cubes
 * left floating after a removal below them stay where they are. Links live only on visible
 * faces: removing a cube takes its links with it, and a cube can't be placed where it would
 * hide links.
 */
export class World {
  readonly #cubes = new Set<CellKey>();
  readonly #links = new Map<FaceKey, Links>();
  readonly #listeners = new Set<(edit: Edit) => void>();

  has(cell: Cell): boolean {
    return this.#cubes.has(cellKey(cell));
  }

  /** True if a cube could go in `cell`: it's empty and wouldn't hide any links. */
  canPlace(cell: Cell): boolean {
    return !this.has(cell) && !facesCoveredBy(cell).some((face) => this.linksAt(face));
  }

  linksAt(face: Face): Links | undefined {
    return this.#links.get(faceKey(face));
  }

  /** Returns false if the cell was already occupied or the cube would hide links. */
  add(cell: Cell): boolean {
    return this.apply({ add: [cell] }).added.length > 0;
  }

  /** Returns false if the cell was already empty. */
  remove(cell: Cell): boolean {
    return this.apply({ remove: [cell] }).removed.length > 0;
  }

  /**
   * Applies removals, then additions, then links, as one change, notifying listeners at most
   * once. That order lets one change re-add a cube and the links on it.
   */
  apply({ add = [], remove = [], links = [] }: Changes): Edit {
    const edit: Edit = { added: [], removed: [], links: [] };
    for (const cell of remove) this.#removeCube(cell, edit);
    edit.added = add.filter((cell) => this.#addCube(cell));
    for (const change of links) this.#setLinks(change, edit);
    if (edit.removed.length > 0 || edit.added.length > 0 || edit.links.length > 0) {
      this.#emit(edit);
    }
    return edit;
  }

  #removeCube(cell: Cell, edit: Edit): void {
    if (!this.#cubes.delete(cellKey(cell))) return;
    edit.removed.push(cell);
    for (const face of facesOf(cell)) this.#writeLinks(face, null, edit);
  }

  #addCube(cell: Cell): boolean {
    if (!this.canPlace(cell)) return false;
    this.#cubes.add(cellKey(cell));
    return true;
  }

  /** Links need a cube under them and nothing covering them. */
  #setLinks({ face, links }: LinkChange, edit: Edit): void {
    if (links && (!this.has(face.cell) || this.has(cellBeyond(face)))) return;
    this.#writeLinks(face, links, edit);
  }

  #writeLinks(face: Face, links: Links | null, edit: Edit): void {
    const key = faceKey(face);
    const from = this.#links.get(key) ?? null;
    if (from === links) return;
    if (links) this.#links.set(key, links);
    else this.#links.delete(key);
    edit.links.push({ face, from, to: links });
  }

  get size(): number {
    return this.#cubes.size;
  }

  /** How many faces have links on them. */
  get linkedFaceCount(): number {
    return this.#links.size;
  }

  /** The middle of all the cubes, weighing each the same; null when there are none. */
  get centreOfVolume(): Vec3 | null {
    if (this.size === 0) return null;
    const sum = [0, 0, 0];
    for (const cell of this.cells()) for (const i of [0, 1, 2]) sum[i]! += cell[i]! + 0.5;
    const [x, y, z] = sum.map((total) => total / this.size) as [number, number, number];
    return [x, y, z];
  }

  *cells(): IterableIterator<Cell> {
    for (const key of this.#cubes) yield parseCellKey(key);
  }

  /** Every face with links on it, and its links. */
  *linkedFaces(): IterableIterator<[Face, Links]> {
    for (const [key, links] of this.#links) yield [parseFaceKey(key), links];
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
