import type { Object3D } from "three";
import type { Cell } from "../cell";
import type { Edit } from "../world";

/**
 * How paths look. The path rules (links.ts, paths.ts) decide which face edges are linked, and
 * how the surface folds where a path carries on from one face to the next; a theme draws
 * that. See themes/rails for one.
 */
export interface PathTheme {
  /** Everything the theme draws. Added to the scene once. */
  readonly object: Object3D;
  /** Redraws whatever `edit` may have changed: see `cellsAffectedBy` in paths.ts. */
  apply(edit: Edit): void;
  /** How the theme changes the cubes themselves, if it does. */
  readonly cubeStyle?: CubeStyle;
}

/** Name of the per-instance attribute holding each cube's `CubeStyle` mask. */
export const CUBE_STYLE_ATTRIBUTE = "aCubeStyle";

/** The parts of a Three.js shader that a theme may change. */
export interface ShaderSource {
  vertexShader: string;
  fragmentShader: string;
}

/**
 * A change to how cubes are drawn, such as slots cut for paths to run through. Each cube gets
 * a bit mask, which the cube shader reads as `attribute uint aCubeStyle`.
 */
export interface CubeStyle {
  /** The mask for the cube in `cell`, worked out again for cubes near each edit. */
  maskOf(cell: Cell): number;
  /** Changes the cube shader to read the mask. */
  patchShader(shader: ShaderSource): void;
}
