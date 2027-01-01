import { describe, expect, it } from "vitest";
import { gesture } from "./test/helpers";

describe("clicking", () => {
  it("clicks with the left button", () => {
    expect(gesture().click("left")).toClick("left");
  });

  it("removes with the right button", () => {
    expect(gesture().click("right")).toClick("right");
  });

  it("treats Ctrl+click as a right-click", () => {
    expect(gesture().keyDown("Control").click("left")).toClick("right");
  });

  it("doesn't click after a drag", () => {
    expect(gesture().drag("left", 30)).not.toClick();
  });

  it("does nothing on a middle click", () => {
    expect(gesture().click("middle")).not.toClick();
  });
});

describe("panning with the mouse", () => {
  it("pans on right-drag", () => {
    expect(gesture().drag("right", 30)).toMoveCamera();
  });

  it("pans on middle-drag", () => {
    expect(gesture().drag("middle", 30)).toMoveCamera();
  });

  it("pans on Ctrl+left-drag", () => {
    expect(gesture().keyDown("Control").drag("left", 30)).toMoveCamera();
  });

  it("doesn't pan on left-drag", () => {
    expect(gesture().drag("left", 30)).not.toMoveCamera();
  });
});

describe("pressing two mouse buttons together", () => {
  it("doesn't pan when the mouse moves afterwards", () => {
    expect(bothButtons().moveBy(150, 60)).not.toMoveCamera();
  });

  it("still clicks next time", () => {
    expect(bothButtons().moveBy(150).click("left")).toClick("left");
  });
});

describe("a press the browser cancels", () => {
  it("doesn't click", () => {
    expect(gesture().press("left").cancel()).not.toClick();
  });

  it("stops the pan", () => {
    expect(gesture().press("right").moveBy(30).cancel().moveBy(30)).toPreview("left");
  });

  it("leaves the next click working", () => {
    expect(gesture().press("left").cancel().click("left")).toClick("left");
  });
});

describe("the hover preview", () => {
  it("previews building", () => {
    expect(gesture().moveBy(10)).toPreview("left");
  });

  it("previews removal while Ctrl is held", () => {
    expect(gesture().keyDown("Control").moveBy(10)).toPreview("right");
  });

  it("previews removal while the right button is down", () => {
    expect(gesture().press("right")).toPreview("right");
  });

  it("ignores Shift", () => {
    expect(gesture().keyDown("Shift").moveBy(10)).toPreview("left");
  });

  it("goes back to building when Ctrl is let go", () => {
    expect(gesture().keyDown("Control").keyUp("Control")).toPreview("left");
  });

  it("previews building after Ctrl is let go during a pan", () => {
    const pan = gesture().keyDown("Control").press("left").moveBy(30).keyUp("Control");
    expect(pan.moveBy(30).release("left").moveBy(5)).toPreview("left");
  });

  it("refreshes when a button goes down, even with Ctrl already held", () => {
    expect(gesture().keyDown("Control").moveBy(10).press("left")).toPreview("right");
  });

  it("notices Ctrl from a pointer event when its key press was missed", () => {
    expect(gesture().send({ type: "pointermove", x: 5, y: 5, ctrlKey: true })).toPreview("right");
  });

  it("stays put while panning", () => {
    expect(gesture().press("right").moveBy(30).moveBy(30)).not.toPreview("left");
  });

  it("doesn't treat a pinch as Ctrl", () => {
    expect(gesture().moveBy(10).send(pinch())).toPreview("left");
  });
});

describe("keyboard panning", () => {
  it("pans while a WASD key is held", () => {
    expect(gesture().keyDown("KeyD")).toKeepKeyPanning();
  });

  it("stops when the key is let go", () => {
    expect(gesture().keyDown("KeyD").keyUp("KeyD")).not.toKeepKeyPanning();
  });

  it.each(["Control", "Meta", "Alt"])("stops when the key is let go with %s held", (modifier) => {
    expect(gesture().keyDown("KeyD").keyDown(modifier).keyUp("KeyD")).not.toKeepKeyPanning();
  });

  it("forgets held keys when Cmd is let go, as macOS sends no keyup for them", () => {
    expect(gesture().keyDown("KeyD").keyDown("Meta").keyUp("Meta")).not.toKeepKeyPanning();
  });

  it("doesn't start with Ctrl held", () => {
    expect(gesture().keyDown("Control").keyDown("KeyD")).not.toKeepKeyPanning();
  });

  it("stops when the window loses focus", () => {
    expect(gesture().keyDown("KeyD").blur()).not.toKeepKeyPanning();
  });
});

describe("keyboard commands", () => {
  it("undoes with Ctrl+Z", () => {
    expect(gesture().keyDown("Control").keyDown("KeyZ")).toRunCommands("undo");
  });

  it("rotates once per arrow key press", () => {
    expect(gesture().keyDown("ArrowLeft").keyUp("ArrowLeft")).toRunCommands("rotateLeft");
  });

  it("rotates only once while an arrow key is held", () => {
    const held = gesture().keyDown("ArrowLeft").keyDown("ArrowLeft").keyDown("ArrowLeft");
    expect(held).toRunCommands("rotateLeft");
  });

  it("toggles the link tool only once while T is held", () => {
    expect(gesture().keyDown("KeyT").keyDown("KeyT").keyDown("KeyT")).toRunCommands(
      "toggleLinkTool",
    );
  });

  it("keeps undoing while Ctrl+Z is held", () => {
    expect(gesture().keyDown("Control").keyDown("KeyZ").keyDown("KeyZ")).toRunCommands(
      "undo",
      "undo",
    );
  });
});

describe("the wheel", () => {
  it("zooms with a mouse wheel", () => {
    expect(gesture().wheel(-100)).toMoveCamera();
  });

  it("pans with a trackpad scroll", () => {
    expect(gesture().wheel(-8, { deltaX: 5 })).toMoveCamera();
  });
});

function pinch() {
  return { type: "wheel", x: 5, y: 5, deltaX: 0, deltaY: 10, ctrlKey: true } as const;
}

/** Presses right then left, then lets go of right then left. */
function bothButtons() {
  return gesture().press("right").press("left").release("right").release("left");
}
