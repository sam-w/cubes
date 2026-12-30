import { type Cell, type CellKey, cellKey, parseCellKey } from "./cell";
import {
  type Face,
  type FaceKey,
  type Piece,
  cellBeyond,
  faceKey,
  facesCoveredBy,
  facesOf,
  parseFaceKey,
} from "./track";

/** The piece wanted on a face; null clears it. */
export interface TrackChange {
  face: Face;
  piece: Piece | null;
}

/** What happened to the track on one face. */
export interface TrackEdit {
  face: Face;
  from: Piece | null;
  to: Piece | null;
}

/** Cells to add and remove, and track to set, in one change. */
export interface Changes {
  add?: readonly Cell[];
  remove?: readonly Cell[];
  tracks?: readonly TrackChange[];
}

/**
 * What a change actually did, with no-ops left out: adding to full or blocked cells,
 * removing empty ones, and track that can't go where it was asked to.
 */
export interface Edit {
  added: Cell[];
  removed: Cell[];
  tracks: TrackEdit[];
}

/**
 * The set of placed cubes and the track laid on their faces. Any cell can hold a cube, so
 * cubes left floating after a removal below them stay where they are. Track lives only on
 * visible faces: removing a cube takes its track with it, and a cube can't be placed where
 * it would hide track.
 */
export class World {
  readonly #cubes = new Set<CellKey>();
  readonly #tracks = new Map<FaceKey, Piece>();
  readonly #listeners = new Set<(edit: Edit) => void>();

  has(cell: Cell): boolean {
    return this.#cubes.has(cellKey(cell));
  }

  /** True if a cube could go in `cell`: it's empty and wouldn't hide any track. */
  canPlace(cell: Cell): boolean {
    return !this.has(cell) && !facesCoveredBy(cell).some((face) => this.trackAt(face));
  }

  trackAt(face: Face): Piece | undefined {
    return this.#tracks.get(faceKey(face));
  }

  /** Returns false if the cell was already occupied or the cube would hide track. */
  add(cell: Cell): boolean {
    return this.apply({ add: [cell] }).added.length > 0;
  }

  /** Returns false if the cell was already empty. */
  remove(cell: Cell): boolean {
    return this.apply({ remove: [cell] }).removed.length > 0;
  }

  /**
   * Applies removals, then additions, then track, as one change, notifying listeners at most
   * once. That order lets one change re-add a cube and the track on it.
   */
  apply({ add = [], remove = [], tracks = [] }: Changes): Edit {
    const edit: Edit = { added: [], removed: [], tracks: [] };
    for (const cell of remove) this.#removeCube(cell, edit);
    edit.added = add.filter((cell) => this.#addCube(cell));
    for (const change of tracks) this.#setTrack(change, edit);
    if (edit.removed.length > 0 || edit.added.length > 0 || edit.tracks.length > 0) {
      this.#emit(edit);
    }
    return edit;
  }

  #removeCube(cell: Cell, edit: Edit): void {
    if (!this.#cubes.delete(cellKey(cell))) return;
    edit.removed.push(cell);
    for (const face of facesOf(cell)) this.#writeTrack(face, null, edit);
  }

  #addCube(cell: Cell): boolean {
    if (!this.canPlace(cell)) return false;
    this.#cubes.add(cellKey(cell));
    return true;
  }

  /** Track needs a cube under it and nothing covering it. */
  #setTrack({ face, piece }: TrackChange, edit: Edit): void {
    if (piece && (!this.has(face.cell) || this.has(cellBeyond(face)))) return;
    this.#writeTrack(face, piece, edit);
  }

  #writeTrack(face: Face, piece: Piece | null, edit: Edit): void {
    const key = faceKey(face);
    const from = this.#tracks.get(key) ?? null;
    if (from === piece) return;
    if (piece) this.#tracks.set(key, piece);
    else this.#tracks.delete(key);
    edit.tracks.push({ face, from, to: piece });
  }

  get size(): number {
    return this.#cubes.size;
  }

  /** How many faces have track on them. */
  get trackCount(): number {
    return this.#tracks.size;
  }

  *cells(): IterableIterator<Cell> {
    for (const key of this.#cubes) yield parseCellKey(key);
  }

  *tracks(): IterableIterator<[Face, Piece]> {
    for (const [key, piece] of this.#tracks) yield [parseFaceKey(key), piece];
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
