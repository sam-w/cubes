import { describe, expect, it } from "vitest";
import {
  bottomFaceOf,
  groundAt,
  leftClick,
  leftClickIn,
  leftFaceOf,
  rightClick,
  rightFaceOf,
  rightOf,
  topFaceOf,
  topOf,
  trackClick,
  trackRightClick,
  worldWith,
  worldWithTrack,
} from "./test/helpers";

describe("left click", () => {
  it("places a cube above when clicking a cube's top face", () => {
    expect(leftClick(topFaceOf([2, 0, 3]))).toPlaceAt([2, 1, 3]);
  });

  it("builds outward along +X from a cube's right face", () => {
    expect(leftClick(rightFaceOf([2, 4, 3]))).toPlaceAt([3, 4, 3]);
  });

  it("builds outward along +Z from a cube's left face", () => {
    expect(leftClick(leftFaceOf([2, 4, 3]))).toPlaceAt([2, 4, 4]);
  });

  it("never builds below the ground", () => {
    expect(leftClick(bottomFaceOf([0, 0, 0]))).toDoNothing();
  });

  it("builds under a floating cube, down to the ground", () => {
    expect(leftClick(bottomFaceOf([0, 1, 0]))).toPlaceAt([0, 0, 0]);
  });

  it("places on the ground cell containing the point, flooring negatives", () => {
    expect(leftClick(groundAt(-0.4, 2.9))).toPlaceAt([-1, 0, 2]);
  });

  it("does nothing when the ray hits nothing", () => {
    expect(leftClick(null)).toDoNothing();
  });
});

describe("right click", () => {
  it("removes the cube whose top face was clicked", () => {
    expect(rightClick(topFaceOf([1, 4, 1]))).toRemoveAt([1, 4, 1]);
  });

  it("removes the cube whose right face was clicked", () => {
    expect(rightClick(rightFaceOf([1, 4, 1]))).toRemoveAt([1, 4, 1]);
  });

  it("removes the cube whose left face was clicked", () => {
    expect(rightClick(leftFaceOf([1, 4, 1]))).toRemoveAt([1, 4, 1]);
  });

  it("does nothing on empty ground", () => {
    expect(rightClick(groundAt(0.5, 0.5))).toDoNothing();
  });
});

describe("left click with the track tool", () => {
  it("lays track on the clicked top face", () => {
    expect(trackClick(topFaceOf([2, 0, 3]))).toLayTrackOn(topOf([2, 0, 3]));
  });

  it("lays track on the clicked side face", () => {
    expect(trackClick(rightFaceOf([2, 0, 3]))).toLayTrackOn(rightOf([2, 0, 3]));
  });

  it("does nothing on the ground", () => {
    expect(trackClick(groundAt(0.5, 0.5))).toDoNothing();
  });
});

describe("right click with the track tool", () => {
  it("lifts track from the clicked face", () => {
    const world = worldWithTrack(topOf([0, 0, 0]), "cross");
    expect(trackRightClick(topFaceOf([0, 0, 0]), world)).toLiftTrackFrom(topOf([0, 0, 0]));
  });

  it("does nothing on a face with no track", () => {
    expect(trackRightClick(topFaceOf([0, 0, 0]), worldWith([0, 0, 0]))).toDoNothing();
  });

  it("never removes the cube", () => {
    expect(trackRightClick(leftFaceOf([0, 0, 0]), worldWith([0, 0, 0]))).toDoNothing();
  });
});

describe("building next to track", () => {
  it("won't place a cube onto a tracked face", () => {
    const world = worldWithTrack(topOf([0, 0, 0]), "cross");
    expect(leftClickIn(world, topFaceOf([0, 0, 0]))).toDoNothing();
  });

  it("won't place a cube on the ground beside a tracked side face", () => {
    const world = worldWithTrack(rightOf([0, 0, 0]), "cross");
    expect(leftClickIn(world, groundAt(1.5, 0.5))).toDoNothing();
  });
});
