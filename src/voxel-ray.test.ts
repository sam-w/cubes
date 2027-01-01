import { describe, expect, it } from "vitest";
import {
  aimAt,
  aimDownAt,
  cast,
  castWithin,
  cellTowardCamera,
  centreOfFace,
  groundPoint,
  leftCentreOf,
  rayFrom,
  rightCentreOf,
  topCentreOf,
  visibleSides,
} from "./test/helpers";

describe("castRay — ground", () => {
  it("lands on the ground when nothing is in the way", () => {
    expect(cast(aimAt(groundPoint(2.5, -1.5)))).toHitGroundAt(2.5, -1.5);
  });

  it("lands on the ground straight below a vertical ray", () => {
    expect(cast(aimDownAt(-0.25, 3.75))).toHitGroundAt(-0.25, 3.75);
  });

  it("sees past a cube to the ground just beside it", () => {
    expect(cast(aimAt(groundPoint(1.2, 0.5)), [0, 0, 0])).toHitGroundAt(1.2, 0.5);
  });

  it("sees through the ground from below, to the bottom of a cube", () => {
    expect(cast(rayFrom(0.5, -10, 0.5, [0, 1, 0]), [0, 1, 0])).toHitFaceOf([0, 1, 0], "bottom");
  });

  it("misses everything looking up through empty ground", () => {
    expect(castWithin(100, rayFrom(0.5, -10, 0.5, [1, 1, 1]))).toMissEverything();
  });
});

describe("castRay — cube faces", () => {
  it("hits the top of a cube", () => {
    expect(cast(aimAt(topCentreOf([0, 0, 0])), [0, 0, 0])).toHitTopOf([0, 0, 0]);
  });

  it("hits the right face of a cube", () => {
    expect(cast(aimAt(rightCentreOf([0, 0, 0])), [0, 0, 0])).toHitRightOf([0, 0, 0]);
  });

  it("hits the left face of a cube", () => {
    expect(cast(aimAt(leftCentreOf([0, 0, 0])), [0, 0, 0])).toHitLeftOf([0, 0, 0]);
  });

  it("hits the top of a stack, not the cube underneath", () => {
    expect(cast(aimDownAt(0.5, 0.5), [0, 0, 0], [0, 1, 0])).toHitTopOf([0, 1, 0]);
  });

  it("hits the nearer of two cubes in line", () => {
    expect(cast(aimAt(topCentreOf([0, 0, 0])), [0, 0, 0], [1, 1, 1])).toHitTopOf([1, 1, 1]);
  });

  it("finds cubes at negative coordinates", () => {
    expect(cast(aimAt(topCentreOf([-3, 0, -2])), [-3, 0, -2])).toHitTopOf([-3, 0, -2]);
  });

  it("puts a ray along a grid line into the cell on its positive side", () => {
    expect(cast(aimDownAt(1, 1), [1, 0, 1])).toHitTopOf([1, 0, 1]);
  });

  it("hits a cube with a ray running level with the ground", () => {
    expect(cast(rayFrom(10, 0.5, 0.5, [-1, 0, 0]), [0, 0, 0])).toHitRightOf([0, 0, 0]);
  });
});

describe.each([0, 1, 2, 3])("castRay — world turned %i times", (turns) => {
  const cube = [0, 0, 0] as const;

  it.each(visibleSides(turns))("hits the visible %s face", (face) => {
    expect(cast(aimAt(centreOfFace(cube, face), { turns }), cube)).toHitFaceOf(cube, face);
  });

  it("hits the top face", () => {
    expect(cast(aimAt(topCentreOf(cube), { turns }), cube)).toHitTopOf(cube);
  });

  it("hits the cube nearer the camera when two are in line", () => {
    const nearer = cellTowardCamera(cube, { turns });
    expect(cast(aimAt(topCentreOf(cube), { turns }), cube, nearer)).toHitTopOf(nearer);
  });
});

describe("castRay — misses", () => {
  it("misses everything when pointed at the sky", () => {
    expect(cast(rayFrom(0, 1, 0, [0, 1, 0]))).toMissEverything();
  });

  it("misses everything when running level above an empty ground", () => {
    expect(cast(rayFrom(0, 0.5, 0, [1, 0, 0]))).toMissEverything();
  });

  it("gives up beyond its maximum distance", () => {
    expect(castWithin(10, aimAt(groundPoint(0, 0)))).toMissEverything();
  });
});
