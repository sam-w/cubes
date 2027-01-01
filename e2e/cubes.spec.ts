import { centreOfFace, groundPoint, rightCentreOf, topCentreOf } from "../src/test/helpers/rays";
import { test } from "./game";
import { expect } from "./matchers";

const cube = [0, 0, 0] as const;
/** The middle of a two-cube stack at [4, 0, 4]. */
const STACK_CENTRE = [4.5, 1, 4.5] as const;

test.describe("building", () => {
  test("places a cube on the ground cell you click", async ({ openGame }) => {
    const game = await openGame();
    await game.click(groundPoint(2.5, 1.5));
    await expect(game).toHaveCubes([2, 0, 1]);
  });

  test("stacks a cube on a top face", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.click(topCentreOf(cube));
    await expect(game).toHaveCubes(cube, [0, 1, 0]);
  });

  test("builds outward from a side face", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.click(rightCentreOf(cube));
    await expect(game).toHaveCubes(cube, [1, 0, 0]);
  });

  test("shows a ghost where a click would build", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.hover(topCentreOf(cube));
    await expect(game).toShowGhostAt([0, 1, 0]);
  });
});

test.describe("linking face edges", () => {
  const top = { cell: cube, side: "+y" } as const;
  const crossing = "bottom-top+left-right" as const;

  test("cycles to a crossing after seven clicks with the link tool", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.press("t");
    for (let i = 0; i < 7; i++) await game.click(topCentreOf(cube));
    await expect(game).toLink(top, crossing);
  });

  test("unlinks a face on right-click", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube], links: [[top, crossing]] });
    await game.press("t");
    await game.rightClick(topCentreOf(cube));
    await expect(game).toHaveNoLinks(top);
  });

  test("won't build a cube over links", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube], links: [[top, crossing]] });
    await game.click(topCentreOf(cube));
    await expect(game).toHaveCubes(cube);
  });

  test("deletes all links but keeps the cubes with the link tool", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube], links: [[top, crossing]] });
    await game.press("t");
    await game.button("Delete all track").click();
    await expect(game).toHaveNoLinks(top);
    await expect(game).toHaveCubes(cube);
  });

  test("switches to the link tool from the toolbar", async ({ openGame }) => {
    const game = await openGame();
    await game.button("Lay track").click();
    await expect(game).toBeInMode("link");
  });

  test("switches back to building on a second T", async ({ openGame }) => {
    const game = await openGame();
    await game.press("t");
    await game.press("t");
    await expect(game).toBeInMode("build");
  });
});

test.describe("removing", () => {
  test("removes a cube on right-click", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube, [0, 1, 0]] });
    await game.rightClick(topCentreOf([0, 1, 0]));
    await expect(game).toHaveCubes(cube);
  });

  test("removes a cube on Ctrl+click", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.ctrlClick(topCentreOf(cube));
    await expect(game).toHaveCubes();
  });

  test("previews removal while Ctrl is held", async ({ openGame, page }) => {
    const game = await openGame({ cubes: [cube] });
    await page.keyboard.down("Control");
    await game.hover(topCentreOf(cube));
    await expect(game).toShowRemovalAt(cube);
  });

  test("keeps showing the build ghost while Shift is held", async ({ openGame, page }) => {
    const game = await openGame({ cubes: [cube] });
    await page.keyboard.down("Shift");
    await game.hover(topCentreOf(cube));
    await expect(game).toShowGhostAt([0, 1, 0]);
  });

  test("pans on right-drag instead of removing", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    const before = await game.view();
    await game.rightDrag(topCentreOf(cube), 120, 40);
    await expect(game).toHavePannedFrom(before);
    await expect(game).toHaveCubes(cube);
  });

  test("drops the removal preview when Ctrl is let go during a pan", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.ctrlDragReleasingCtrlHalfway(topCentreOf(cube), 180, 60);
    await game.hover(topCentreOf(cube));
    await expect(game).toShowGhostAt([0, 1, 0]);
  });
});

test.describe("pressing two mouse buttons together", () => {
  test("doesn't pan when the mouse moves afterwards", async ({ openGame }) => {
    const game = await openGame();
    await game.pressBothButtons(groundPoint(0.5, 0.5));
    const before = await game.view();
    await game.moveMouseBy(150, 60);
    await expect(game).not.toHavePannedFrom(before);
  });

  test("still builds on the next click", async ({ openGame }) => {
    const game = await openGame();
    await game.pressBothButtons(groundPoint(0.5, 0.5));
    await game.click(groundPoint(3.5, 3.5));
    await expect(game).toHaveCubes([3, 0, 3]);
  });
});

test.describe("camera", () => {
  test("zooms towards the cursor", async ({ openGame }) => {
    const game = await openGame();
    await game.wheelAt(groundPoint(3, -2), -300);
    await expect(game).toBeZoomedIn();
    await expect(game).toHaveUnderCursor(groundPoint(3, -2));
  });

  test("pans with WASD", async ({ openGame }) => {
    const game = await openGame();
    const before = await game.view();
    await game.holdKeyDuring("KeyD", () => expect(game).toHavePannedFrom(before));
  });

  for (const modifier of ["Control", "Meta", "Alt"]) {
    test(`stops panning when a pan key is released while ${modifier} is held`, async ({
      openGame,
    }) => {
      const game = await openGame();
      const before = await game.view();
      const panned = () => expect(game).toHavePannedFrom(before);
      await game.releaseKeyWhileHolding("KeyD", modifier, panned);
      await expect(game).toHoldStill();
    });
  }

  test("rotates the world with the arrow keys", async ({ openGame }) => {
    const game = await openGame();
    await game.press("ArrowLeft");
    await expect(game).toBeTurned(1);
  });

  test("turns the world about the middle of its cubes", async ({ openGame }) => {
    const game = await openGame({
      cubes: [
        [4, 0, 4],
        [4, 1, 4],
      ],
    });
    const before = await game.screenPointOf(STACK_CENTRE);
    await game.press("ArrowLeft");
    await expect(game).toShowPointAt(STACK_CENTRE, before);
  });

  test("flips the world about the middle of its cubes", async ({ openGame }) => {
    const game = await openGame({
      cubes: [
        [4, 0, 4],
        [4, 1, 4],
      ],
    });
    const before = await game.screenPointOf(STACK_CENTRE);
    await game.press("ArrowUp");
    await expect(game).toShowPointAt(STACK_CENTRE, before);
  });

  test("keeps a flipped view across a reload", async ({ openGame }) => {
    const game = await openGame({
      cubes: [
        [4, 0, 4],
        [4, 1, 4],
      ],
    });
    const before = await game.screenPointOf(STACK_CENTRE);
    await game.press("ArrowUp");
    await expect(game).toShowPointAt(STACK_CENTRE, before);
    await game.reload();
    await expect(game).toShowPointAt(STACK_CENTRE, before);
  });

  test("flips the world upside down with the up arrow", async ({ openGame }) => {
    const game = await openGame();
    await game.press("ArrowUp");
    await expect(game).toBeFlipped();
  });

  test("flips the world back with the down arrow", async ({ openGame }) => {
    const game = await openGame({ view: { flipped: true } });
    await game.press("ArrowDown");
    await expect(game).not.toBeFlipped();
  });

  test("builds on the faces you can see after flipping and rotating", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube], view: { flipped: true } });
    await game.press("ArrowLeft");
    await game.click(centreOfFace(cube, "+z"));
    await expect(game).toHaveCubes(cube, [0, 0, 1]);
  });

  test("builds under a cube after flipping the world upside down", async ({ openGame }) => {
    const game = await openGame({ cubes: [[0, 1, 0]], view: { flipped: true } });
    await game.click(centreOfFace([0, 1, 0], "bottom"));
    await expect(game).toHaveCubes([0, 1, 0], cube);
  });

  test("builds on the faces you can see after rotating", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.press("ArrowLeft");
    await game.click(centreOfFace(cube, "-x"));
    await expect(game).toHaveCubes(cube, [-1, 0, 0]);
  });

  test("keeps the ghost still while panning", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.hover(topCentreOf(cube));
    const before = await game.view();
    await game.holdKeyDuring("KeyD", () => expect(game).toHavePannedFrom(before));
    await expect(game).toShowGhostAt([0, 1, 0]);
  });
});

test.describe("panel and history", () => {
  test("starts with nothing to undo or redo", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await expect(game.button("Undo")).toBeDisabled();
    await expect(game.button("Redo")).toBeDisabled();
  });

  test("undoes and redoes with the panel buttons", async ({ openGame }) => {
    const game = await openGame();
    await game.click(groundPoint(0.5, 0.5));
    await game.button("Undo").click();
    await expect(game).toHaveCubes();
    await game.button("Redo").click();
    await expect(game).toHaveCubes(cube);
  });

  test("undoes with the keyboard shortcut", async ({ openGame }) => {
    const game = await openGame();
    await game.click(groundPoint(0.5, 0.5));
    await game.press("ControlOrMeta+z");
    await expect(game).toHaveCubes();
  });

  test("brings everything back after Delete all and Undo", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube, [0, 1, 0], [4, 0, 4]] });
    await game.button("Delete all").click();
    await expect(game).toHaveCubes();
    await game.button("Undo").click();
    await expect(game).toHaveCubes(cube, [0, 1, 0], [4, 0, 4]);
  });
});

test.describe("toolbar focus", () => {
  test("ignores Space after a press that slid off a button", async ({ openGame, page }) => {
    const game = await openGame({ cubes: [cube] });
    await game.slideOffButton("Delete all");
    await page.keyboard.press("Space");
    await expect(game).toHaveCubes(cube);
  });

  test("keeps keyboard focus on a button after using it", async ({ openGame, page }) => {
    const game = await openGame({ cubes: [cube] });
    await game.button("Rotate left").focus();
    await page.keyboard.press("Enter");
    await expect(game.button("Rotate left")).toBeFocused();
  });
});

test.describe("persistence", () => {
  test("keeps cubes and the view across a reload", async ({ openGame }) => {
    const game = await openGame();
    await game.click(groundPoint(0.5, 0.5));
    await game.press("ArrowLeft");
    await game.reload();
    await expect(game).toHaveCubes(cube);
    await expect(game).toBeTurned(1);
  });
});
