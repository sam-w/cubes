import { Color, Mesh, PlaneGeometry, ShaderMaterial, type Vector3 } from "three";

const MAX_DOTS_PER_UNIT = 6;
/** Minimum on-screen gap between dots, in pixels. */
const MIN_DOT_SPACING_PX = 8;

const dotsPerUnit = (pixelsPerUnit: number): number =>
  Math.min(MAX_DOTS_PER_UNIT, Math.max(1, Math.floor(pixelsPerUnit / MIN_DOT_SPACING_PX)));

/** Big enough to fill the view at minimum zoom; re-centred under the camera every frame. */
const SIZE = 1000;

const vertexShader = /* glsl */ `
  varying vec2 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/** Grid lines drawn as dots; uDotsPerUnit drops as you zoom out so dots never merge. */
const fragmentShader = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uLine;
  uniform float uDotsPerUnit;
  varying vec2 vWorld;
  const float DOT_RADIUS_PX = 1.1;

  // Pixel distance to the nearest dot on the grid lines running along one axis.
  float dotDistance(float across, float along, float pxAcross, float pxAlong) {
    float toLine = abs(fract(across + 0.5) - 0.5) / pxAcross;
    float toDot = abs(fract(along * uDotsPerUnit + 0.5) - 0.5) / uDotsPerUnit / pxAlong;
    return length(vec2(toLine, toDot));
  }

  void main() {
    vec2 px = fwidth(vWorld);
    float d = min(
      dotDistance(vWorld.x, vWorld.y, px.x, px.y),
      dotDistance(vWorld.y, vWorld.x, px.y, px.x)
    );
    float dotMask = 1.0 - smoothstep(DOT_RADIUS_PX - 0.5, DOT_RADIUS_PX + 0.5, d);
    gl_FragColor = vec4(mix(uBase, uLine, dotMask), 1.0);
    #include <colorspace_fragment>
  }
`;

/** An infinite-looking grid on the y=0 plane, one line per world unit. */
export function createGrid(): {
  mesh: Mesh;
  follow: (target: Vector3, pixelsPerUnit: number) => void;
} {
  const geometry = new PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uBase: { value: new Color("#2b303b") },
      uLine: { value: new Color("#5a6273") },
      uDotsPerUnit: { value: MAX_DOTS_PER_UNIT },
    },
  });
  const mesh = new Mesh(geometry, material);
  const follow = (target: Vector3, pixelsPerUnit: number) => {
    mesh.position.set(Math.round(target.x), 0, Math.round(target.z));
    material.uniforms.uDotsPerUnit!.value = dotsPerUnit(pixelsPerUnit);
  };
  return { mesh, follow };
}
