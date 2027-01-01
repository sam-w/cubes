import { BoxGeometry, EdgesGeometry, Group, LineBasicMaterial, LineSegments } from "three";
import type { Cell } from "./cell";
import { CubeMeshes } from "./cubes";
import { IsoCamera } from "./iso-camera";
import { type Links, isLinks } from "./links";
import { createStage } from "./stage";
import {
  SAMPLE_FACE,
  type SampleJoin,
  isSampleJoin,
  sampleOf,
  sampleWorld,
} from "./themes/samples";
import { THEMES, type ThemeName, isThemeName } from "./themes/themes";
import { World } from "./world";

/**
 * Shows one path theme on one sample (see themes/samples.ts), from the front and from behind:
 * `theme-preview.html?theme=rails&links=left-right%2Bbottom&join=inside`. The browser tests
 * snapshot it. Only the sample's own cube is drawn solid: the cubes around it that make the
 * joins are outlines, so they can't hide the face.
 */

/** Size of each of the two views, in pixels. */
const VIEW_SIZE = 360;
const ZOOM = 3.6;
/** The middle of the block of cubes a sample can use, around the sample face. */
const CENTRE = [0.5, 1, 0.5] as const;
/** The front view is the game's starting view; the back view is turned half way round. */
const VIEW_TURNS = [0, 2];
const OUTLINE_COLOR = "#8a93a6";

interface Request {
  theme: ThemeName;
  links: Links;
  join: SampleJoin;
}

/** Reads what to show from the URL. A "+" in the links may arrive as a space. */
function readRequest(search: string): Request {
  const params = new URLSearchParams(search);
  const theme = params.get("theme") ?? "rails";
  const links = (params.get("links") ?? "bottom-top").replaceAll(" ", "+");
  const join = params.get("join") ?? "unjoined";
  if (!isThemeName(theme) || !isLinks(links) || !isSampleJoin(join)) {
    throw new Error(`No preview for theme=${theme}, links=${links}, join=${join}`);
  }
  return { theme, links, join };
}

/** Faint outlines of `cells`. */
function outlinesOf(cells: Cell[]): Group {
  const group = new Group();
  const geometry = new EdgesGeometry(new BoxGeometry(1, 1, 1));
  const material = new LineBasicMaterial({ color: OUTLINE_COLOR });
  for (const [x, y, z] of cells) {
    const outline = new LineSegments(geometry, material);
    outline.position.set(x + 0.5, y + 0.5, z + 0.5);
    group.add(outline);
  }
  return group;
}

function cameraTurned(turns: number): IsoCamera {
  const camera = new IsoCamera();
  camera.resize(VIEW_SIZE, VIEW_SIZE);
  camera.setView({ x: 0, y: 0, z: 0, zoom: ZOOM, turns, flipped: false });
  camera.centreOn(CENTRE);
  return camera;
}

function show({ theme, links, join }: Request, canvas: HTMLCanvasElement): void {
  const sample = sampleOf(links, join);
  const world = sampleWorld(sample);
  const paths = THEMES[theme](world);
  paths.apply({ added: [...world.cells()], removed: [], links: [] });
  const solid = new World();
  solid.add(SAMPLE_FACE.cell);
  const cubes = new CubeMeshes(solid, () => {}, paths.cubeStyle);
  cubes.apply({ added: [SAMPLE_FACE.cell], removed: [] });

  const { renderer, scene, sun } = createStage(canvas);
  renderer.setPixelRatio(1);
  renderer.setSize(VIEW_SIZE * VIEW_TURNS.length, VIEW_SIZE);
  renderer.setScissorTest(true);
  scene.add(cubes.mesh, paths.object, outlinesOf(sample.cubes.slice(1)));
  for (const [i, turns] of VIEW_TURNS.entries()) {
    const camera = cameraTurned(turns);
    sun.follow(camera);
    renderer.setViewport(i * VIEW_SIZE, 0, VIEW_SIZE, VIEW_SIZE);
    renderer.setScissor(i * VIEW_SIZE, 0, VIEW_SIZE, VIEW_SIZE);
    renderer.render(scene, camera.camera);
  }
  canvas.dataset.rendered = "";
}

const canvas = document.querySelector<HTMLCanvasElement>("#preview");
if (!canvas) throw new Error("Missing #preview canvas");
show(readRequest(location.search), canvas);
