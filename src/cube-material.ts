import {
  DataTexture,
  LinearMipmapLinearFilter,
  MeshLambertMaterial,
  RGBAFormat,
  SRGBColorSpace,
} from "three";
import { receiveShadowsWithoutLeaks } from "./soft-shadows";
import { BEND_RUN } from "./track-geometry";
import { SLOT_WIDTH } from "./track-slots";

const TEXTURE_SIZE = 64;
const BORDER_PX = 3;
/** Brightness of a fully occluded corner, as a fraction of the lit colour. */
const AO_DARKEST = 0.55;

/** Name of the per-instance neighbour mask attribute; see `occlusionMask` in `occlusion.ts`. */
export const OCCLUSION_ATTRIBUTE = "aOcclusion";

/** Name of the per-instance slot mask attribute; see `slotMask` in `track-slots.ts`. */
export const SLOT_ATTRIBUTE = "aSlots";

/** White face with a darker border, so neighbouring cubes stay distinguishable. */
function createFaceTexture(): DataTexture {
  const data = new Uint8Array(TEXTURE_SIZE * TEXTURE_SIZE * 4);
  for (let i = 0; i < TEXTURE_SIZE * TEXTURE_SIZE; i++) {
    const x = i % TEXTURE_SIZE;
    const y = Math.floor(i / TEXTURE_SIZE);
    const edge = Math.min(x, y, TEXTURE_SIZE - 1 - x, TEXTURE_SIZE - 1 - y) < BORDER_PX;
    data.fill(edge ? 150 : 255, i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const texture = new DataTexture(data, TEXTURE_SIZE, TEXTURE_SIZE, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** GLSL for cube-mesh shaders: the per-instance neighbour mask, and 1.0 where `offset` holds a cube. */
export const NEIGHBOUR_GLSL = /* glsl */ `
  attribute uint ${OCCLUSION_ATTRIBUTE};

  float neighbour(ivec3 offset) {
    uint bit = uint((offset.x + 1) * 9 + (offset.y + 1) * 3 + (offset.z + 1));
    return float((${OCCLUSION_ATTRIBUTE} >> bit) & 1u);
  }
`;

/** GLSL twin of `cornerOcclusion` in `occlusion.ts`; computes all four corners of a face. */
const vertexHeader = /* glsl */ `
  ${NEIGHBOUR_GLSL}
  varying vec4 vCornerOcclusion;
  varying vec2 vFaceUv;

  float cornerOcclusion(ivec3 n, ivec3 u, ivec3 v) {
    float side1 = neighbour(n + u);
    float side2 = neighbour(n + v);
    if (side1 > 0.5 && side2 > 0.5) return 3.0;
    return side1 + side2 + neighbour(n + u + v);
  }
`;

/** Picks the face's two in-plane axes (x, y, z order, as in `occlusion.ts`) from its normal. */
const vertexMain = /* glsl */ `
  ivec3 n = ivec3(round(normal));
  ivec3 u = n.x != 0 ? ivec3(0, 1, 0) : ivec3(1, 0, 0);
  ivec3 v = n.z != 0 ? ivec3(0, 1, 0) : ivec3(0, 0, 1);
  vCornerOcclusion = vec4(
    cornerOcclusion(n, -u, -v),
    cornerOcclusion(n, u, -v),
    cornerOcclusion(n, -u, v),
    cornerOcclusion(n, u, v)
  );
  vFaceUv = vec2(dot(position, vec3(u)), dot(position, vec3(v))) + 0.5;
`;

/** Blends the corner values across the face, so there is no seam along the triangle diagonal. */
const fragmentHeader = /* glsl */ `
  varying vec4 vCornerOcclusion;
  varying vec2 vFaceUv;
`;

const fragmentMain = /* glsl */ `
  float occlusion = mix(
    mix(vCornerOcclusion.x, vCornerOcclusion.y, vFaceUv.x),
    mix(vCornerOcclusion.z, vCornerOcclusion.w, vFaceUv.x),
    vFaceUv.y
  );
  diffuseColor.rgb *= mix(1.0, ${AO_DARKEST.toFixed(2)}, occlusion / 3.0);
`;

function addAmbientOcclusion(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${vertexHeader}`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertexMain}`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${fragmentHeader}`)
    .replace("#include <map_fragment>", `#include <map_fragment>\n${fragmentMain}`);
}

/** Passes the slot mask and the unit-cube position on to the fragment shader. */
const slotVertexHeader = /* glsl */ `
  attribute uint ${SLOT_ATTRIBUTE};
  flat varying uint vSlots;
  varying vec3 vCubePosition;
`;

/**
 * GLSL twin of `slotBit` in `track-slots.ts`: leaves out each slot, the part of an edge's
 * corner outside the curve of the rail's bend, from the cube's faces.
 */
const slotFragmentHeader = /* glsl */ `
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

function cutSlots(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${slotVertexHeader}`)
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>\nvSlots = ${SLOT_ATTRIBUTE};\nvCubePosition = position;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${slotFragmentHeader}`)
    .replace(
      "#include <clipping_planes_fragment>",
      "#include <clipping_planes_fragment>\nif (inSlot(vCubePosition)) discard;",
    );
}

/** The cube material: bordered faces with ambient occlusion read from `OCCLUSION_ATTRIBUTE`. */
export function createCubeMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ color: "#e8b86b", map: createFaceTexture() });
  material.onBeforeCompile = (shader) => {
    receiveShadowsWithoutLeaks(shader);
    addAmbientOcclusion(shader);
    cutSlots(shader);
  };
  return material;
}
