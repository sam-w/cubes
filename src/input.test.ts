import { describe, expect, it } from "vitest";
import {
  type KeyInput,
  classifyWheel,
  effectiveButton,
  isDrag,
  panDirection,
  shortcutFor,
} from "./input";
import { ctrlKeyOn } from "./test/helpers";

const mouseWheel = (deltaY: number) =>
  classifyWheel({ deltaX: 0, deltaY, ctrlKey: false, wheelDeltaY: -1.2 * deltaY });
const trackpadScroll = (deltaX: number, deltaY: number) =>
  classifyWheel({ deltaX, deltaY, ctrlKey: false, wheelDeltaY: -3 * deltaY });
const pinch = (deltaY: number) => classifyWheel({ deltaX: 0, deltaY, ctrlKey: true });
const press = (code: string, modifiers: Partial<KeyInput> = {}) =>
  shortcutFor({
    code,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...modifiers,
  });
const zoomFactor = (action: ReturnType<typeof classifyWheel>) =>
  action.kind === "zoom" ? action.factor : Number.NaN;

describe("click vs drag", () => {
  it("treats small pointer travel as a click", () => {
    expect(isDrag(2, 2)).toBe(false);
  });

  it("treats travel past the threshold as a drag", () => {
    expect(isDrag(3, 3)).toBe(true);
  });
});

describe("mouse buttons", () => {
  it("treats Ctrl+click as a right-click", () => {
    expect(effectiveButton(0, true)).toBe(2);
  });

  it("leaves a plain left click alone", () => {
    expect(effectiveButton(0, false)).toBe(0);
  });

  it("leaves Ctrl+middle-click alone", () => {
    expect(effectiveButton(1, true)).toBe(1);
  });
});

describe("keyboard pan direction", () => {
  it("is zero with no keys held", () => {
    expect(panDirection([])).toEqual([0, 0]);
  });

  it("cancels out opposing keys", () => {
    expect(panDirection(["KeyA", "KeyD"])).toEqual([0, 0]);
  });

  it("is normalised on diagonals so they aren't faster", () => {
    expect(Math.hypot(...panDirection(["KeyW", "KeyD"]))).toBeCloseTo(1);
  });

  it("ignores the arrow keys, which rotate instead", () => {
    expect(panDirection(["ArrowLeft", "ArrowUp"])).toEqual([0, 0]);
  });
});

describe("wheel", () => {
  it("zooms in when the mouse wheel scrolls up", () => {
    expect(zoomFactor(mouseWheel(-100))).toBeGreaterThan(1);
  });

  it("zooms out when pinching closed", () => {
    expect(zoomFactor(pinch(10))).toBeLessThan(1);
  });

  it("pans on trackpad two-finger scroll", () => {
    expect(trackpadScroll(5, -8)).toEqual({ kind: "pan", dx: 5, dy: -8 });
  });
});

describe("keyboard shortcuts", () => {
  it("undoes with Cmd+Z", () => {
    expect(press("KeyZ", { metaKey: true })).toBe("undo");
  });

  it("undoes with Ctrl+Z", () => {
    expect(press("KeyZ", { ctrlKey: true })).toBe("undo");
  });

  it("redoes with Cmd+Shift+Z", () => {
    expect(press("KeyZ", { metaKey: true, shiftKey: true })).toBe("redo");
  });

  it("redoes with Ctrl+Y", () => {
    expect(press("KeyY", { ctrlKey: true })).toBe("redo");
  });

  it("rotates left and right with the arrow keys", () => {
    expect([press("ArrowLeft"), press("ArrowRight")]).toEqual(["rotateLeft", "rotateRight"]);
  });

  it("leaves Cmd+arrow to the browser", () => {
    expect(press("ArrowLeft", { metaKey: true })).toBeNull();
  });

  it("ignores a plain Z", () => {
    expect(press("KeyZ")).toBeNull();
  });
});

// Known bug: shortcuts read the physical key (`code`), not the letter typed (`key`).
describe("keyboard shortcuts on other layouts", () => {
  it("undoes with Ctrl+Z on a US keyboard", () => {
    expect(ctrlKeyOn("qwerty", "z")).toTrigger("undo");
  });

  it.fails("undoes with Ctrl+Z on a German keyboard", () => {
    expect(ctrlKeyOn("qwertz", "z")).toTrigger("undo");
  });

  it.fails("redoes with Ctrl+Y on a German keyboard", () => {
    expect(ctrlKeyOn("qwertz", "y")).toTrigger("redo");
  });

  it.fails("undoes with Ctrl+Z on a French keyboard", () => {
    expect(ctrlKeyOn("azerty", "z")).toTrigger("undo");
  });
});
