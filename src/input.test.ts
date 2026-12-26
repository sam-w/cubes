import { describe, expect, it } from "vitest";
import { classifyWheel, effectiveButton, isDrag, panDirection } from "./input";

const mouseWheel = (deltaY: number) =>
  classifyWheel({ deltaX: 0, deltaY, ctrlKey: false, wheelDeltaY: -1.2 * deltaY });
const trackpadScroll = (deltaX: number, deltaY: number) =>
  classifyWheel({ deltaX, deltaY, ctrlKey: false, wheelDeltaY: -3 * deltaY });
const pinch = (deltaY: number) => classifyWheel({ deltaX: 0, deltaY, ctrlKey: true });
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

  it("does not double up when WASD and arrows point the same way", () => {
    expect(panDirection(["KeyD", "ArrowRight"])).toEqual([1, 0]);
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
