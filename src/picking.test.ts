import { describe, expect, it } from "vitest";
import { groundAt, leftClick, rightClick, sideFaceOf, topFaceOf } from "./test/helpers";

describe("left click", () => {
  it("places a cube above when clicking a cube's top face", () => {
    expect(leftClick(topFaceOf([2, 0, 3]))).toPlaceAt([2, 1, 3]);
  });

  it("does nothing on a cube's side face", () => {
    expect(leftClick(sideFaceOf([2, 0, 3]))).toDoNothing();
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

  it("removes the cube whose side face was clicked", () => {
    expect(rightClick(sideFaceOf([1, 4, 1]))).toRemoveAt([1, 4, 1]);
  });

  it("does nothing on empty ground", () => {
    expect(rightClick(groundAt(0.5, 0.5))).toDoNothing();
  });
});
