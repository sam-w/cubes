import { CUBE_STYLE_ATTRIBUTE, type ShaderSource } from "../theme";
import { BEND_RUN } from "./rails";
import { SLOT_WIDTH } from "./slots";

/** Passes the slot mask and the unit-cube position on to the fragment shader. */
const vertexHeader = /* glsl */ `
  attribute uint ${CUBE_STYLE_ATTRIBUTE};
  flat varying uint vSlots;
  varying vec3 vCubePosition;
`;

/**
 * GLSL twin of `slotBit` in `slots.ts`: leaves out each slot, the part of an edge's corner
 * outside the curve of the rail's bend, from the cube's faces.
 */
const fragmentHeader = /* glsl */ `
  flat varying uint vSlots;
  varying vec3 vCubePosition;

  bool inSlot(vec3 p) {
    for (int axis = 0; axis < 3; axis++) {
      if (abs(p[axis]) >= ${(SLOT_WIDTH / 2).toFixed(4)}) continue;
      int i = (axis + 1) % 3;
      int j = (axis + 2) % 3;
      uint bit = uint(axis * 4 + (p[i] > 0.0 ? 1 : 0) + (p[j] > 0.0 ? 2 : 0));
      if (((vSlots >> bit) & 1u) == 0u) continue;
      vec2 fromCurve = abs(vec2(p[i], p[j])) - ${(0.5 - BEND_RUN).toFixed(4)};
      if (min(fromCurve.x, fromCurve.y) > 0.0 && length(fromCurve) > ${BEND_RUN.toFixed(4)} - 0.001) {
        return true;
      }
    }
    return false;
  }
`;

/** Cuts the slots in each cube's `slotMask` out of its faces. */
export function cutSlots(shader: ShaderSource): void {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${vertexHeader}`)
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\nvSlots = ${CUBE_STYLE_ATTRIBUTE};\nvCubePosition = position;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${fragmentHeader}`)
    .replace(
      "#include <clipping_planes_fragment>",
      "#include <clipping_planes_fragment>\nif (inSlot(vCubePosition)) discard;",
    );
}
