import { AgXToneMapping, AmbientLight, Color, PCFShadowMap, Scene, WebGLRenderer } from "three";
import { Sun } from "./sun";

/**
 * Overall brightness before tone mapping. AgX rolls bright faces off instead of clipping them,
 * so the top and the sun-facing sides keep distinct shades, but it darkens midtones: this lifts
 * them back.
 */
const EXPOSURE = 1.4;

/**
 * Fill light for faces the sun doesn't reach, the same on every face (bottoms included, seen when
 * the world is flipped). Cool, so against the warm sun unlit faces read as shade by hue as well
 * as by brightness.
 */
const FILL_COLOR = "#a9bbdf";
const FILL_INTENSITY = 0.7;

/** The renderer, and the lit scene it draws: shared by the game and the theme preview. */
export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = EXPOSURE;

  const scene = new Scene();
  scene.background = new Color("#1d2027");
  scene.add(new AmbientLight(FILL_COLOR, FILL_INTENSITY));
  const sun = new Sun(scene);
  return { renderer, scene, sun };
}
