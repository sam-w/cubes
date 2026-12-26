import { AmbientLight, Color, DirectionalLight, Scene, WebGLRenderer } from "three";
import { Controls } from "./controls";
import { Game } from "./game";
import { createGrid } from "./grid";
import { IsoCamera } from "./iso-camera";
import { createViewSaver, loadView, persistentWorld } from "./persistence";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
if (!canvas) throw new Error("Missing #game canvas");

const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new Scene();
scene.background = new Color("#1d2027");
// Light from (+X, +Y, +Z) at different strengths, so top, right and left faces each get a shade.
const sun = new DirectionalLight("#ffffff", 2.2);
sun.position.set(2, 4, 1);
scene.add(new AmbientLight("#ffffff", 0.9), sun);

const camera = new IsoCamera();
const grid = createGrid();
scene.add(grid.mesh);

const store = window.sessionStorage;
const world = persistentWorld(store);
const savedView = loadView(store);
if (savedView) camera.setView(savedView);
const viewSaver = createViewSaver(store, () => camera.view);
window.addEventListener("pagehide", () => viewSaver.flush());
const game = new Game(world, camera, scene, canvas);
const controls = new Controls(canvas, camera, game);

function resize(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.resize(window.innerWidth, window.innerHeight);
  game.dirty = true;
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  controls.tick(Math.min((now - last) / 1000, 0.1));
  last = now;
  viewSaver.tick();
  if (!game.dirty) return;
  game.dirty = false;
  grid.follow(camera.target, camera.pixelsPerUnit);
  renderer.render(scene, camera.camera);
});
