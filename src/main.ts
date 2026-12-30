import { AmbientLight, Color, DirectionalLight, Scene, Vector3, WebGLRenderer } from "three";
import { Controls } from "./controls";
import { Game } from "./game";
import { Editor } from "./history";
import { createGrid } from "./grid";
import { IsoCamera } from "./iso-camera";
import { installTestHook } from "./test-hook";
import { Panel } from "./panel";
import { createViewSaver, loadView, persistentWorld } from "./persistence";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
if (!canvas) throw new Error("Missing #game canvas");

const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new Scene();
scene.background = new Color("#1d2027");
// Light hits the top, right and left faces at different strengths so each gets its own shade.
// It turns with the camera, so the shading on screen stays the same after a rotation.
const SUN_DIRECTION = new Vector3(2, 4, 1);
const sun = new DirectionalLight("#ffffff", 2.2);
scene.add(new AmbientLight("#ffffff", 0.9), sun);

const UP = new Vector3(0, 1, 0);
const camera = new IsoCamera();
const grid = createGrid();
scene.add(grid.mesh);

const store = window.sessionStorage;
const world = persistentWorld(store);
const savedView = loadView(store);
if (savedView) camera.setView(savedView);
const viewSaver = createViewSaver(store, () => camera.view);
window.addEventListener("pagehide", () => viewSaver.flush());
const editor = new Editor(world);
const panel = new Panel(document.body, (command) => game.command(command));
const game = new Game({
  world,
  editor,
  camera,
  scene,
  canvas,
  onStatus: (status) => panel.update(status),
});
const controls = new Controls(canvas, camera, game);
installTestHook({ world, camera, game });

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
  if (camera.tick(now)) game.cameraMoved();
  if (!game.dirty) return;
  game.dirty = false;
  grid.follow(camera.target, camera.pixelsPerUnit);
  sun.position.copy(SUN_DIRECTION).applyAxisAngle(UP, camera.yaw);
  renderer.render(scene, camera.camera);
});
