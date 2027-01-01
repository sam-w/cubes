import { expect as base } from "@playwright/test";
import type { Cell } from "../src/cell";
import type { Links } from "../src/links";
import type { SavedView } from "../src/persistence";
import type { Mode, Target, Vec3 } from "../src/picking";
import type { Face } from "../src/surface";
import type { CubesGame } from "./game";

/** How long a game-state matcher keeps retrying before it fails. */
const TIMEOUT_MS = 2000;
const CURSOR_TOLERANCE_PX = 1.5;
/** How long the camera must not move for `toHoldStill` to pass. */
const STILL_WINDOW_MS = 300;

const formatCell = (cell: readonly number[]) => `[${cell.join(", ")}]`;
const sortCells = (cells: Cell[]) =>
  cells.toSorted((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
const formatFace = ({ cell, side }: Face) => `the ${side} face of ${formatCell(cell)}`;
function describeTarget(t: Target | null): string {
  if (!t) return "nothing";
  if (t.kind === "cycleLinks") return `links to change on ${formatFace(t.face)}`;
  if (t.kind === "unlink") return `links to lift from ${formatFace(t.face)}`;
  return `${t.kind === "place" ? "a ghost" : "a removal highlight"} at ${formatCell(t.cell)}`;
}
const sameFace = (a: Face, b: Face) => formatFace(a) === formatFace(b);

/**
 * Retries `read` until `check` passes or the timeout runs out, like Playwright's
 * own web-first assertions. `describe` turns the last value read into "it showed …" text.
 */
async function poll<T>(
  isNot: boolean,
  read: () => Promise<T>,
  check: (value: T) => boolean,
  describe: (value: T) => string,
  expectation: string,
) {
  const deadline = Date.now() + TIMEOUT_MS;
  let value = await read();
  while (check(value) === isNot && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    value = await read();
  }
  const pass = check(value);
  const not = isNot ? "not " : "";
  return { pass, message: () => `expected game ${not}${expectation}, but ${describe(value)}` };
}

const sameCells = (a: Cell[], b: Cell[]) =>
  JSON.stringify(sortCells(a)) === JSON.stringify(sortCells(b));

const describeLinks = (links: Links | null) => (links ? `${links} links` : "no links");

/** Polls the links on `face` until they are `expected` (null: none). */
function pollLinks(isNot: boolean, game: CubesGame, face: Face, expected: Links | null) {
  const linksOn = async () =>
    (await game.linkedFaces()).find(([f]) => sameFace(f, face))?.[1] ?? null;
  return poll(
    isNot,
    linksOn,
    (actual) => actual === expected,
    (actual) => `it has ${describeLinks(actual)} there`,
    `to have ${describeLinks(expected)} on ${formatFace(face)}`,
  );
}

export const expect = base.extend({
  /** The world holds exactly these cubes, in any order. */
  async toHaveCubes(game: CubesGame, ...cells: Cell[]) {
    return poll(
      this.isNot,
      game.cubes,
      (actual) => sameCells(actual, cells),
      (actual) => `it holds [${sortCells(actual).map(formatCell).join(", ")}]`,
      `to hold [${sortCells(cells).map(formatCell).join(", ")}]`,
    );
  },

  /** The hover preview shows a ghost cube at `cell`: a click would place there. */
  async toShowGhostAt(game: CubesGame, cell: Cell) {
    return poll(
      this.isNot,
      game.hoverTarget,
      (t) => t?.kind === "place" && formatCell(t.cell) === formatCell(cell),
      (t) => `it shows ${describeTarget(t)}`,
      `to show a ghost at ${formatCell(cell)}`,
    );
  },

  /** The hover preview marks the cube at `cell` for removal. */
  async toShowRemovalAt(game: CubesGame, cell: Cell) {
    return poll(
      this.isNot,
      game.hoverTarget,
      (t) => t?.kind === "remove" && formatCell(t.cell) === formatCell(cell),
      (t) => `it shows ${describeTarget(t)}`,
      `to show a removal highlight at ${formatCell(cell)}`,
    );
  },

  /** The world has exactly `links` on `face`. */
  async toLink(game: CubesGame, face: Face, links: Links) {
    return pollLinks(this.isNot, game, face, links);
  },

  /** The world has no links on `face`. */
  async toHaveNoLinks(game: CubesGame, face: Face) {
    return pollLinks(this.isNot, game, face, null);
  },

  /** The game is using this tool. */
  async toBeInMode(game: CubesGame, mode: Mode) {
    return poll(
      this.isNot,
      game.mode,
      (actual) => actual === mode,
      (actual) => `it is in ${actual} mode`,
      `to be in ${mode} mode`,
    );
  },

  /** The world is turned counter-clockwise this many quarter turns. */
  async toBeTurned(game: CubesGame, turns: number) {
    return poll(
      this.isNot,
      game.view,
      (v) => v.turns === turns,
      (v) => `it is turned ${v.turns} times`,
      `to be turned ${turns} times`,
    );
  },

  /** The world is upside down. */
  async toBeFlipped(game: CubesGame) {
    return poll(
      this.isNot,
      game.view,
      (v) => v.flipped,
      (v) => (v.flipped ? "it is upside down" : "it is the right way up"),
      "to be upside down",
    );
  },

  /** Once the camera settles, world `point` appears at `spot` on screen. */
  async toShowPointAt(game: CubesGame, point: Vec3, spot: { x: number; y: number }) {
    const read = async () => ({
      settled: await game.page.evaluate(() => window.cubesTestHook!.isSettled()),
      at: await game.screenPointOf(point),
    });
    return poll(
      this.isNot,
      read,
      ({ settled, at }) =>
        settled && Math.hypot(at.x - spot.x, at.y - spot.y) < CURSOR_TOLERANCE_PX,
      ({ at }) => `it shows it at (${at.x}, ${at.y})`,
      `to show ${formatCell(point)} at (${spot.x}, ${spot.y})`,
    );
  },

  /** The camera has panned away from where `before` was taken. */
  async toHavePannedFrom(game: CubesGame, before: SavedView) {
    return poll(
      this.isNot,
      game.view,
      (v) => v.x !== before.x || v.z !== before.z,
      (v) => `it is looking at (${v.x}, ${v.z})`,
      `to have panned from (${before.x}, ${before.z})`,
    );
  },

  /** The camera stays put: it doesn't move over a short window. */
  async toHoldStill(game: CubesGame) {
    const movement = async () => {
      const from = await game.view();
      await new Promise((resolve) => setTimeout(resolve, STILL_WINDOW_MS));
      return { from, to: await game.view() };
    };
    return poll(
      this.isNot,
      movement,
      ({ from, to }) => from.x === to.x && from.z === to.z,
      ({ from, to }) =>
        `it moved from (${from.x}, ${from.z}) to (${to.x}, ${to.z}) in ${STILL_WINDOW_MS}ms`,
      "to hold still",
    );
  },

  /** The camera is zoomed in past its default. */
  async toBeZoomedIn(game: CubesGame) {
    return poll(
      this.isNot,
      game.view,
      (v) => v.zoom > 1,
      (v) => `its zoom is ${v.zoom}`,
      "to be zoomed in",
    );
  },

  /** World point `point` is on screen right under the mouse. */
  async toHaveUnderCursor(game: CubesGame, point: Vec3) {
    const offset = async () => {
      const { x, y } = await game.screenPointOf(point);
      return Math.hypot(x - game.mouse.x, y - game.mouse.y);
    };
    return poll(
      this.isNot,
      offset,
      (d) => d <= CURSOR_TOLERANCE_PX,
      (d) => `it is ${d.toFixed(1)}px from the cursor`,
      `to have ${formatCell(point)} under the cursor`,
    );
  },
});
