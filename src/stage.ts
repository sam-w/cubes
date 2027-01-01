import { AmbientLight, Color, PCFShadowMap, Scene, WebGLRenderer } from "three";
import { Sun } from "./sun";

/** The renderer, and the lit scene it draws: shared by the game and the theme preview. */
export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color("#1d2027");
  scene.add(new AmbientLight("#ffffff", 0.35));
  const sun = new Sun(scene);
  return { renderer, scene, sun };
}
