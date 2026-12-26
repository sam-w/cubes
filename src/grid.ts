import { Color, Mesh, PlaneGeometry, ShaderMaterial, type Vector3 } from "three";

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

const fragmentShader = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uLine;
  varying vec2 vWorld;
  void main() {
    vec2 distToLine = abs(fract(vWorld - 0.5) - 0.5) / fwidth(vWorld);
    float line = 1.0 - min(min(distToLine.x, distToLine.y), 1.0);
    gl_FragColor = vec4(mix(uBase, uLine, line), 1.0);
    #include <colorspace_fragment>
  }
`;

/** An infinite-looking grid on the y=0 plane, one line per world unit. */
export function createGrid(): { mesh: Mesh; follow: (target: Vector3) => void } {
  const geometry = new PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uBase: { value: new Color("#2b303b") },
      uLine: { value: new Color("#454c5c") },
    },
  });
  const mesh = new Mesh(geometry, material);
  const follow = (target: Vector3) => {
    mesh.position.set(Math.round(target.x), 0, Math.round(target.z));
  };
  return { mesh, follow };
}
