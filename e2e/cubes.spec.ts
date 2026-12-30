import { centreOfFace, groundPoint, rightCentreOf, topCentreOf } from "../src/test/helpers/rays";
import { test } from "./game";
import { expect } from "./matchers";

const cube = [0, 0, 0] as const;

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

  // Known bug: letting go of Ctrl during a press never turns remove mode off (controls.ts).
  test.fail("drops the removal preview when Ctrl is let go during a pan", async ({ openGame }) => {
    const game = await openGame({ cubes: [cube] });
    await game.ctrlDragReleasingCtrlHalfway(topCentreOf(cube), 180, 60);
    await game.hover(topCentreOf(cube));
    await expect(game).toShowGhostAt([0, 1, 0]);
  });
});

// Known bug: the browser sends one pointerup, for the last button released, so a press
// that began with the other button is never cleared (controls.ts).
test.describe("pressing two mouse buttons together", () => {
  test.fail("doesn't pan when the mouse moves afterwards", async ({ openGame }) => {
    const game = await openGame();
    await game.pressBothButtons(groundPoint(0.5, 0.5));
    const before = await game.view();
    await game.moveMouseBy(150, 60);
    await expect(game).not.toHavePannedFrom(before);
  });

  test.fail("still builds on the next click", async ({ openGame }) => {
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
    await game.holdKey("KeyD", 250);
    await expect(game).toHavePannedFrom(before);
  });

  // Known bug: a pan key released with a modifier down stays held (controls.ts).
  for (const modifier of ["Control", "Meta", "Alt"]) {
    test.fail(
      `stops panning when a pan key is released while ${modifier} is held`,
      async ({ openGame }) => {
        const game = await openGame();
        await game.releaseKeyWhileHolding("KeyD", modifier);
        await expect(game).toHoldStill();
      },
    );
  }

  test("rotates the world with the arrow keys", async ({ openGame }) => {
    const game = await openGame();
    await game.press("ArrowLeft");
    await expect(game).toBeTurned(1);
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
    await game.holdKey("KeyD", 250);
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
