import { AgXToneMapping, Color, HemisphereLight, PCFShadowMap, Scene, WebGLRenderer } from "three";
import { Sun } from "./sun";

/**
 * Overall brightness before tone mapping. AgX rolls bright faces off instead of clipping them,
 * so the top and the sun-facing sides keep distinct shades, but it darkens midtones: this lifts
 * them back.
 */
const EXPOSURE = 1.4;

/**
 * Fill light for faces the sun doesn't reach: cool from above, a dimmer shade of the same blue
 * from below. Against the warm sun, unlit faces read as shade by hue as well as by brightness.
 * Sides get less fill than tops, and bottoms (seen when the world is flipped) less again, but all
 * keep one hue.
 */
const SKY_COLOR = "#9bb4e0";
const GROUND_COLOR = "#6c7e9e";
const FILL_INTENSITY = 1.1;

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
  scene.add(new HemisphereLight(SKY_COLOR, GROUND_COLOR, FILL_INTENSITY));
  const sun = new Sun(scene);
  return { renderer, scene, sun };
}
