import { describe, expect, it } from "vitest";
import type { Face } from "./surface";
import { World } from "./world";
import { changesDuring, rightOf, topOf, worldWith, worldWithLinks } from "./test/helpers";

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

describe("the centre of the world's volume", () => {
  it("is the middle of a lone cube", () => {
    expect(worldWith([2, 0, -1])).toHaveCentreOfVolumeAt([2.5, 0.5, -0.5]);
  });

  it("weighs every cube the same", () => {
    expect(worldWith([0, 0, 0], [1, 0, 0], [5, 0, 0])).toHaveCentreOfVolumeAt([2.5, 0.5, 0.5]);
  });

  it("rises with a stack", () => {
    expect(worldWith([0, 0, 0], [0, 1, 0], [0, 2, 0])).toHaveCentreOfVolumeAt([0.5, 1.5, 0.5]);
  });

  it("doesn't exist in an empty world", () => {
    expect(new World()).toHaveCentreOfVolumeAt(null);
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
      links: [],
    });
  });
});

const linkAcross = (face: Face) => (world: World) =>
  world.apply({ links: [{ face, links: "bottom-top+left-right" }] });

describe("links in the world", () => {
  const top = topOf([0, 0, 0]);

  it("can't go on a face with no cube", () => {
    expect(changesDuring(new World(), linkAcross(top))).toBe(0);
  });

  it("can't go on a face hidden by another cube", () => {
    expect(changesDuring(worldWith([0, 0, 0], [0, 1, 0]), linkAcross(top))).toBe(0);
  });

  it("go on a visible face in one change", () => {
    expect(changesDuring(worldWith([0, 0, 0]), linkAcross(top))).toBe(1);
  });

  it("go with the cube they're on", () => {
    const world = worldWithLinks(top, "bottom-top+left-right");
    world.remove([0, 0, 0]);
    expect(world).toHaveNoLinks(top);
  });

  it("block a cube that would hide them", () => {
    expect(worldWithLinks(top, "bottom-top+left-right")).toBlockPlacingAt([0, 1, 0]);
  });

  it("block a cube beside a linked side face", () => {
    expect(worldWithLinks(rightOf([0, 0, 0]), "bottom-top+left-right")).toBlockPlacingAt([1, 0, 0]);
  });

  it("leave cells around other faces free", () => {
    expect(worldWithLinks(top, "bottom-top+left-right")).not.toBlockPlacingAt([1, 0, 0]);
  });

  it("aren't touched by refused cubes", () => {
    const world = worldWithLinks(top, "bottom-top+left-right");
    world.add([0, 1, 0]);
    expect(world).toHaveCubes([0, 0, 0]);
  });
});
