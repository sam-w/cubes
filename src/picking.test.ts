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
  linkToolClick,
  linkToolRightClick,
  worldWith,
  worldWithLinks,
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

describe("left click with the link tool", () => {
  it("cycles the links on the clicked top face", () => {
    expect(linkToolClick(topFaceOf([2, 0, 3]))).toCycleLinksOn(topOf([2, 0, 3]));
  });

  it("cycles the links on the clicked side face", () => {
    expect(linkToolClick(rightFaceOf([2, 0, 3]))).toCycleLinksOn(rightOf([2, 0, 3]));
  });

  it("does nothing on the ground", () => {
    expect(linkToolClick(groundAt(0.5, 0.5))).toDoNothing();
  });
});

describe("right click with the link tool", () => {
  it("unlinks the clicked face", () => {
    const world = worldWithLinks(topOf([0, 0, 0]), "bottom-top+left-right");
    expect(linkToolRightClick(topFaceOf([0, 0, 0]), world)).toUnlink(topOf([0, 0, 0]));
  });

  it("does nothing on a face with no links", () => {
    expect(linkToolRightClick(topFaceOf([0, 0, 0]), worldWith([0, 0, 0]))).toDoNothing();
  });

  it("never removes the cube", () => {
    expect(linkToolRightClick(leftFaceOf([0, 0, 0]), worldWith([0, 0, 0]))).toDoNothing();
  });
});

describe("building next to links", () => {
  it("won't place a cube onto a linked face", () => {
    const world = worldWithLinks(topOf([0, 0, 0]), "bottom-top+left-right");
    expect(leftClickIn(world, topFaceOf([0, 0, 0]))).toDoNothing();
  });

  it("won't place a cube on the ground beside a linked side face", () => {
    const world = worldWithLinks(rightOf([0, 0, 0]), "bottom-top+left-right");
    expect(leftClickIn(world, groundAt(1.5, 0.5))).toDoNothing();
  });
});
