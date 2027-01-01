import { describe, expect, it } from "vitest";
import {
  ctrlKeyOn,
  ctrlMouseWheel,
  holding,
  keyPress,
  mouseWheel,
  pinch,
  pressing,
  trackpadScroll,
  travel,
} from "./test/helpers";

describe("click vs drag", () => {
  it("treats small pointer travel as a click", () => {
    expect(travel(2, 2)).not.toCountAsDrag();
  });

  it("treats travel past the threshold as a drag", () => {
    expect(travel(3, 3)).toCountAsDrag();
  });
});

describe("mouse buttons", () => {
  it("treats Ctrl+click as a right-click", () => {
    expect(pressing("left", { ctrl: true })).toBeTreatedAs("right");
  });

  it("leaves a plain left click alone", () => {
    expect(pressing("left")).toBeTreatedAs("left");
  });

  it("leaves Ctrl+middle-click alone", () => {
    expect(pressing("middle", { ctrl: true })).toBeTreatedAs("middle");
  });
});

describe("keyboard pan direction", () => {
  it("is zero with no keys held", () => {
    expect(holding()).toPanNowhere();
  });

  it("cancels out opposing keys", () => {
    expect(holding("KeyA", "KeyD")).toPanNowhere();
  });

  it("pans up the screen with W", () => {
    expect(holding("KeyW")).toPanToward(0, -1);
  });

  it("is normalised on diagonals so they aren't faster", () => {
    expect(holding("KeyW", "KeyD")).toPanAtFullSpeed();
  });

  it("ignores the arrow keys, which rotate instead", () => {
    expect(holding("ArrowLeft", "ArrowUp")).toPanNowhere();
  });
});

describe("wheel", () => {
  it("zooms in when the mouse wheel scrolls up", () => {
    expect(mouseWheel(-100)).toZoomIn();
  });

  it("zooms out when pinching closed", () => {
    expect(pinch(10)).toZoomOut();
  });

  it("pans on trackpad two-finger scroll", () => {
    expect(trackpadScroll(5, -8)).toPanBy(5, -8);
  });

  it("zooms no faster with Ctrl held on a mouse wheel than without", () => {
    expect(ctrlMouseWheel(-100)).toZoomLike(mouseWheel(-100));
  });
});

describe("keyboard shortcuts", () => {
  it("undoes with Cmd+Z", () => {
    expect(keyPress("KeyZ", { metaKey: true })).toTrigger("undo");
  });

  it("undoes with Ctrl+Z", () => {
    expect(keyPress("KeyZ", { ctrlKey: true })).toTrigger("undo");
  });

  it("redoes with Cmd+Shift+Z", () => {
    expect(keyPress("KeyZ", { metaKey: true, shiftKey: true, key: "Z" })).toTrigger("redo");
  });

  it("redoes with Ctrl+Y", () => {
    expect(keyPress("KeyY", { ctrlKey: true })).toTrigger("redo");
  });

  it("rotates left and right with the arrow keys", () => {
    expect(keyPress("ArrowLeft")).toTrigger("rotateLeft");
    expect(keyPress("ArrowRight")).toTrigger("rotateRight");
  });

  it("flips the world up and down with the arrow keys", () => {
    expect(keyPress("ArrowUp")).toTrigger("flipUp");
    expect(keyPress("ArrowDown")).toTrigger("flipDown");
  });

  it("leaves Cmd+arrow to the browser", () => {
    expect(keyPress("ArrowLeft", { metaKey: true })).toTriggerNothing();
  });

  it("ignores a plain Z", () => {
    expect(keyPress("KeyZ")).toTriggerNothing();
  });
});

describe("the link tool shortcut", () => {
  it("toggles the link tool with T", () => {
    expect(keyPress("KeyT")).toTrigger("toggleLinkTool");
  });

  it("ignores Ctrl+T, which belongs to the browser", () => {
    expect(keyPress("KeyT", { ctrlKey: true })).toTriggerNothing();
  });

  it("ignores Shift+T", () => {
    expect(keyPress("KeyT", { shiftKey: true, key: "T" })).toTriggerNothing();
  });
});

describe("keyboard shortcuts on other layouts", () => {
  it("undoes with Ctrl+Z on a US keyboard", () => {
    expect(ctrlKeyOn("qwerty", "z")).toTrigger("undo");
  });

  it("undoes with Ctrl+Z on a German keyboard", () => {
    expect(ctrlKeyOn("qwertz", "z")).toTrigger("undo");
  });

  it("redoes with Ctrl+Y on a German keyboard", () => {
    expect(ctrlKeyOn("qwertz", "y")).toTrigger("redo");
  });

  it("undoes with Ctrl+Z on a French keyboard", () => {
    expect(ctrlKeyOn("azerty", "z")).toTrigger("undo");
  });

  it("falls back to the key's position on a Cyrillic keyboard", () => {
    expect(keyPress("KeyZ", { ctrlKey: true, key: "я" })).toTrigger("undo");
  });
});
