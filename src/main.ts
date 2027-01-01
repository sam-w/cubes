import { AmbientLight, Color, PCFShadowMap, Scene, WebGLRenderer } from "three";
import { Controls } from "./controls";
import { Game } from "./game";
import { Editor } from "./history";
import { createGrid } from "./grid";
import { IsoCamera } from "./iso-camera";
import { installTestHook } from "./test-hook";
import { Panel } from "./panel";
import { createViewSaver, loadView, persistentWorld } from "./persistence";
import { Sun } from "./sun";
import { createRailTheme } from "./themes/rails/rail-theme";

const canvas = document.querySelector<HTMLCanvasElement>("#game");
if (!canvas) throw new Error("Missing #game canvas");

const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

const scene = new Scene();
scene.background = new Color("#1d2027");
scene.add(new AmbientLight("#ffffff", 0.9));
const sun = new Sun(scene);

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

/** Frames are drawn only when something asked for one. */
let needsRender = true;
const requestRender = () => {
  needsRender = true;
};
camera.onChange(requestRender);

const theme = createRailTheme(world);
const game = new Game({ world, editor, camera, scene, theme, requestRender });
const panel = new Panel(document.body, (command) => game.command(command));
game.onStatusChange((status) => panel.update(status));
const controls = new Controls(canvas, camera, game);
installTestHook({ world, camera, game });

function resize(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  controls.tick(Math.min((now - last) / 1000, 0.1));
  last = now;
  viewSaver.tick();
  camera.tick(now);
  if (!needsRender) return;
  needsRender = false;
  grid.follow(camera.target, camera.pixelsPerUnit);
  sun.follow(camera);
  renderer.render(scene, camera.camera);
});
