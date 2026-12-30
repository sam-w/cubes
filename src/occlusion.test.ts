import { describe, expect, it } from "vitest";
import { cellsAround } from "./occlusion";
import { leftCornerOf, rightCornerOf, topCornerOf, worldWith } from "./test/helpers";

const CUBE = [0, 0, 0] as const;
/** The cube at CUBE plus the given neighbours. */
const around = (...neighbours: [number, number, number][]) => worldWith(CUBE, ...neighbours);

describe("ambient occlusion", () => {
  it("leaves a lone cube unoccluded", () => {
    expect(topCornerOf(around(), CUBE, [1, 1])).toBeUnoccluded();
  });

  it("darkens a top corner by one for a cube above one of its edges", () => {
    expect(topCornerOf(around([1, 1, 0]), CUBE, [1, 1])).toBeOccludedBy(1);
  });

  it("darkens a top corner by one for a cube diagonally above it", () => {
    expect(topCornerOf(around([1, 1, 1]), CUBE, [1, 1])).toBeOccludedBy(1);
  });

  it("darkens a top corner by two for an edge cube plus the diagonal", () => {
    expect(topCornerOf(around([1, 1, 0], [1, 1, 1]), CUBE, [1, 1])).toBeOccludedBy(2);
  });

  it("fully darkens a corner between two edge cubes, even without the diagonal", () => {
    expect(topCornerOf(around([1, 1, 0], [0, 1, 1]), CUBE, [1, 1])).toBeOccludedBy(3);
  });

  it("leaves corners away from the neighbour unoccluded", () => {
    expect(topCornerOf(around([1, 1, 0]), CUBE, [-1, 1])).toBeUnoccluded();
  });

  it("ignores a cube beside it at the same height for the top face", () => {
    expect(topCornerOf(around([1, 0, 0]), CUBE, [1, 1])).toBeUnoccluded();
  });

  it("darkens the bottom of a right face standing next to a step", () => {
    expect(rightCornerOf(around([1, -1, 0]), CUBE, [-1, 1])).toBeOccludedBy(1);
  });

  it("darkens a left face where it meets a wall to its right", () => {
    expect(leftCornerOf(around([1, 0, 1]), CUBE, [1, -1])).toBeOccludedBy(1);
  });

  it("reshades the edited cube and all 26 around it", () => {
    expect(cellsAround([5, 5, 5])).toHaveLength(27);
  });
});
