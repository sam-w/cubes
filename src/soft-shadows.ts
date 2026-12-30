import { MeshDepthMaterial, ShaderChunk } from "three";

/**
 * Soft shadows that don't leak light into contact corners, or darken lit faces.
 *
 * Three's PCF filter blurs a shadow by comparing one depth, the pixel's, against several
 * shadow-map samples around it. Beside a contact (a cube resting on another cube or on the
 * ground) some of those samples land on the occluder where it is tilted against, or flush with,
 * the receiving surface, and read as lit: a bright line along every corner on the shadow side.
 * Two changes fix it, and need each other:
 *
 * - Receivers use a receiver-plane depth bias: each sample is compared against the depth the
 *   receiving face itself has at that sample, worked out from the face's normal.
 * - Casters are drawn into the shadow map shrunk by about a texel. That lifts a resting cube's
 *   bottom clear of the surface it stands on, so it is no longer flush with it and reads as an
 *   occluder, and moves each cube's back faces away from its own lit faces, so those can't
 *   shadow themselves near their edges. Shadows shrink by the same sub-pixel amount.
 */

/**
 * How far casters are shrunk in the shadow pass, in shadow-map texels. 1 is the smallest that
 * clears every contact; more visibly trims thin shadows.
 */
const CASTER_INSET_TEXELS = 1;

/** Current caster inset in world units, shared by every caster material (there is one sun). */
const casterInset = { value: 0 };

/** Tells the casters the shadow map's current texel size in world units; call when it changes. */
export function setShadowTexelSize(worldUnits: number): void {
  casterInset.value = CASTER_INSET_TEXELS * worldUnits;
}

/** Depth material for the shadow pass that shrinks unit cubes (centred on the origin) inward. */
export function createCubeCasterMaterial(): MeshDepthMaterial {
  const material = new MeshDepthMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCasterInset = casterInset;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uCasterInset;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed *= 1.0 - 2.0 * uCasterInset;",
      );
  };
  return material;
}

/** The disk samples in three's PCF `getShadow`; the patch must find exactly this many. */
const PCF_TAP =
  /vec3\( shadowCoord\.xy \+ (vogelDiskSample\( \d, 5, phi \) \* radius), shadowCoord\.z \)/g;
const PCF_TAP_COUNT = 5;

/** Works out how the face's shadow-map depth changes per unit of shadow-map uv. */
const vertexHeader = /* glsl */ `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    varying vec2 vShadowDepthSlope;

    vec2 receiverDepthSlope( vec3 worldNormal, mat4 shadowMatrix ) {
      vec3 n = normalize( worldNormal );
      vec3 t1 = normalize( cross( n, abs( n.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ) );
      vec3 t2 = cross( n, t1 );
      vec3 s1 = mat3( shadowMatrix ) * t1;
      vec3 s2 = mat3( shadowMatrix ) * t2;
      mat2 uvPerTangent = mat2( s1.xy, s2.xy );
      if ( abs( determinant( uvPerTangent ) ) < 1e-10 ) return vec2( 0.0 );
      return vec2( s1.z, s2.z ) * inverse( uvPerTangent );
    }
  #endif
`;

const vertexMain = /* glsl */ `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    vShadowDepthSlope = receiverDepthSlope( shadowWorldNormal, directionalShadowMatrix[ 0 ] );
  #endif
`;

const fragmentHeader = /* glsl */ `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    varying vec2 vShadowDepthSlope;
  #else
    const vec2 vShadowDepthSlope = vec2( 0.0 );
  #endif

  /** A PCF sample compared against the receiver plane's depth at the sample, not at the pixel. */
  vec3 receiverPlaneTap( vec4 coord, vec2 offset ) {
    return vec3( coord.xy + offset, coord.z + dot( vShadowDepthSlope, offset ) );
  }
`;

function patchedShadowFragmentChunk(): string {
  let taps = 0;
  const chunk = ShaderChunk.shadowmap_pars_fragment.replace(PCF_TAP, (_match, offset: string) => {
    taps++;
    return `receiverPlaneTap( shadowCoord, ${offset} )`;
  });
  // Fail loudly if a three.js upgrade reshapes the PCF code, rather than silently leaking again.
  if (taps !== PCF_TAP_COUNT) {
    throw new Error(`soft-shadows: expected ${PCF_TAP_COUNT} PCF taps, found ${taps}`);
  }
  return `${fragmentHeader}\n${chunk}`;
}

interface ShaderSource {
  vertexShader: string;
  fragmentShader: string;
}

/** Patches a lit or shadow-receiving material's shaders; call from its `onBeforeCompile`. */
export function receiveShadowsWithoutLeaks(shader: ShaderSource): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <shadowmap_pars_vertex>",
      `#include <shadowmap_pars_vertex>\n${vertexHeader}`,
    )
    .replace("#include <shadowmap_vertex>", `#include <shadowmap_vertex>\n${vertexMain}`);
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <shadowmap_pars_fragment>",
    patchedShadowFragmentChunk(),
  );
}
