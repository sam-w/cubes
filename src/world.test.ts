import { describe, expect, it } from "vitest";
import type { Face } from "./track";
import { World } from "./world";
import { changesDuring, rightOf, topOf, worldWith, worldWithTrack } from "./test/helpers";

const addExisting = (world: World) => world.add([0, 0, 0]);
const removeMissing = (world: World) => world.remove([5, 5, 5]);
const addNew = (world: World) => world.add([1, 0, 0]);
const applyMixed = (world: World) => world.apply({ add: [[1, 0, 0]], remove: [[0, 0, 0]] });

describe("World", () => {
  it("starts empty", () => {
    expect(new World()).toHaveCubes();
  });

  it("stacks a cube on top of an existing one", () => {
    expect(worldWith([0, 0, 0], [0, 1, 0])).toHaveCubes([0, 1, 0], [0, 0, 0]);
  });

  it("keeps cubes floating when the cube below is removed", () => {
    const world = worldWith([0, 0, 0], [0, 1, 0]);
    world.remove([0, 0, 0]);
    expect(world).toHaveCubes([0, 1, 0]);
  });

  it("does not notify when adding to an occupied cell", () => {
    expect(changesDuring(worldWith([0, 0, 0]), addExisting)).toBe(0);
  });

  it("does not notify when removing from an empty cell", () => {
    expect(changesDuring(worldWith([0, 0, 0]), removeMissing)).toBe(0);
  });

  it("notifies once when a cube is added", () => {
    expect(changesDuring(worldWith([0, 0, 0]), addNew)).toBe(1);
  });
});

describe("World.apply", () => {
  it("adds and removes in one change", () => {
    expect(changesDuring(worldWith([0, 0, 0]), applyMixed)).toBe(1);
  });

  it("reports only the changes it actually made", () => {
    expect(
      worldWith([0, 0, 0]).apply({
        add: [
          [0, 0, 0],
          [1, 0, 0],
        ],
        remove: [[9, 9, 9]],
      }),
    ).toEqual({
      added: [[1, 0, 0]],
      removed: [],
      tracks: [],
    });
  });
});

const layCrossOn = (face: Face) => (world: World) =>
  world.apply({ tracks: [{ face, piece: "cross" }] });

describe("track in the world", () => {
  const top = topOf([0, 0, 0]);

  it("can't be laid on a face with no cube", () => {
    expect(changesDuring(new World(), layCrossOn(top))).toBe(0);
  });

  it("can't be laid on a face hidden by another cube", () => {
    expect(changesDuring(worldWith([0, 0, 0], [0, 1, 0]), layCrossOn(top))).toBe(0);
  });

  it("is laid on a visible face in one change", () => {
    expect(changesDuring(worldWith([0, 0, 0]), layCrossOn(top))).toBe(1);
  });

  it("goes with the cube it's on", () => {
    const world = worldWithTrack(top, "cross");
    world.remove([0, 0, 0]);
    expect(world).toHaveNoTrack(top);
  });

  it("blocks a cube that would hide it", () => {
    expect(worldWithTrack(top, "cross")).toBlockPlacingAt([0, 1, 0]);
  });

  it("blocks a cube beside a tracked side face", () => {
    expect(worldWithTrack(rightOf([0, 0, 0]), "cross")).toBlockPlacingAt([1, 0, 0]);
  });

  it("leaves cells around other faces free", () => {
    expect(worldWithTrack(top, "cross")).not.toBlockPlacingAt([1, 0, 0]);
  });

  it("is not touched by refused cubes", () => {
    const world = worldWithTrack(top, "cross");
    world.add([0, 1, 0]);
    expect(world).toHaveCubes([0, 0, 0]);
  });
});
