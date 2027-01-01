import { describe, expect, it } from "vitest";
import { edgeOf, leftOf, rightOf, topOf, worldWith } from "./test/helpers";

const origin = [0, 0, 0] as const;
const top = topOf(origin);

describe("face frames", () => {
  it("puts the top of a side face upwards", () => {
    expect(edgeOf(rightOf(origin), "top")).toPointAlong([0, 1, 0]);
  });

  it("puts the right of the left-facing (+Z) face towards +X", () => {
    expect(edgeOf(leftOf(origin), "right")).toPointAlong([1, 0, 0]);
  });

  it("puts the right of the right-facing (+X) face towards -Z", () => {
    expect(edgeOf(rightOf(origin), "right")).toPointAlong([0, 0, -1]);
  });

  it("puts the top of a cube's top face towards -Z", () => {
    expect(edgeOf(top, "top")).toPointAlong([0, 0, -1]);
  });

  it("puts the right of a cube's top face towards +X", () => {
    expect(edgeOf(top, "right")).toPointAlong([1, 0, 0]);
  });
});

describe("how the surface turns at a face's edge", () => {
  const rightEdge = { face: top, edge: "right" } as const;

  it("lies flat onto the next top face along", () => {
    expect(worldWith(origin, [1, 0, 0])).toFoldAt(rightEdge, "flat");
  });

  it("folds outside, over the cube's own edge onto its side", () => {
    expect(worldWith(origin)).toFoldAt(rightEdge, "outside");
  });

  it("folds inside, up onto a wall", () => {
    expect(worldWith(origin, [1, 1, 0])).toFoldAt(rightEdge, "inside");
  });

  it("folds up the wall even when a cube stands beside it too", () => {
    expect(worldWith(origin, [1, 0, 0], [1, 1, 0])).toFoldAt(rightEdge, "inside");
  });
});
