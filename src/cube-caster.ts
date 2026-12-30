import { MeshDepthMaterial } from "three";
import { NEIGHBOUR_GLSL } from "./cube-material";
import { shadowCasterInset } from "./soft-shadows";
import { SUN_DIRECTION } from "./sun";

/**
 * The cubes as the shadow map sees them: each shrunk inward by `shadowCasterInset`, which keeps
 * soft shadows out of contact corners (see soft-shadows.ts).
 *
 * Shrinking cubes one by one would open a gap wherever two cubes touch only along an edge, and
 * light running from one empty cell beside that edge to the other would shine through it. So
 * corners on such an edge stay where they are: both cubes then meet exactly along it, as the
 * real ones do. Edges the light can't run through keep the inset, which they need for the
 * same reason any contact does.
 */
const vertexHeader = /* glsl */ `
  uniform float uCasterInset;
  uniform vec3 uSunDirection;
  ${NEIGHBOUR_GLSL}

  // True where another cube touches this one only along the edge on these sides of axes a and b,
  // and sunlight runs between the two empty cells beside that edge.
  bool lightCrossesEdge( int a, int b, vec3 side ) {
    if ( uSunDirection[ a ] * side[ a ] * uSunDirection[ b ] * side[ b ] >= 0.0 ) return false;
    ivec3 alongA = ivec3( 0 );
    ivec3 alongB = ivec3( 0 );
    alongA[ a ] = int( side[ a ] );
    alongB[ b ] = int( side[ b ] );
    return neighbour( alongA + alongB ) > 0.5 && neighbour( alongA ) < 0.5 && neighbour( alongB ) < 0.5;
  }

  vec3 casterPosition( vec3 p ) {
    vec3 side = sign( p );
    vec3 q;
    for ( int a = 0; a < 3; a ++ ) {
      bool pinned = lightCrossesEdge( a, ( a + 1 ) % 3, side ) || lightCrossesEdge( a, ( a + 2 ) % 3, side );
      q[ a ] = side[ a ] * ( pinned ? 0.5 : 0.5 - uCasterInset );
    }
    return q;
  }
`;

/** Depth material for the cube mesh's shadow pass. */
export function createCubeCasterMaterial(): MeshDepthMaterial {
  const material = new MeshDepthMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCasterInset = shadowCasterInset;
    shader.uniforms.uSunDirection = { value: SUN_DIRECTION };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${vertexHeader}`)
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed = casterPosition( position );",
      );
  };
  return material;
}
