import { describe, expect, it } from "vitest";
import { persistentWorld } from "./persistence";
import { fakeStorage, reloadFrom, storageWithCubes, storageWithRaw, topOf } from "./test/helpers";

describe("persistent world", () => {
  it("starts empty when nothing is saved", () => {
    expect(persistentWorld(fakeStorage())).toHaveCubes();
  });

  it("restores saved cubes", () => {
    expect(persistentWorld(storageWithCubes([0, 0, 0], [0, 1, 0]))).toHaveCubes(
      [0, 0, 0],
      [0, 1, 0],
    );
  });

  it("keeps placed cubes across a reload", () => {
    const storage = fakeStorage();
    persistentWorld(storage).add([3, 0, -2]);
    expect(reloadFrom(storage)).toHaveCubes([3, 0, -2]);
  });

  it("keeps removals across a reload", () => {
    const storage = storageWithCubes([0, 0, 0], [1, 0, 0]);
    persistentWorld(storage).remove([0, 0, 0]);
    expect(reloadFrom(storage)).toHaveCubes([1, 0, 0]);
  });

  it("starts empty when the saved data is corrupt", () => {
    expect(persistentWorld(storageWithRaw("{not json"))).toHaveCubes();
  });

  it("starts empty when the saved data is from another version", () => {
    expect(persistentWorld(storageWithRaw('{"version":99,"cubes":[[0,0,0]]}'))).toHaveCubes();
  });

  it("skips malformed cells but keeps valid ones", () => {
    const raw = '{"version":1,"cubes":[[0,0,0],[1,"x",0],[1.5,0,0],[2,0]]}';
    expect(persistentWorld(storageWithRaw(raw))).toHaveCubes([0, 0, 0]);
  });

  it("keeps links across a reload", () => {
    const storage = fakeStorage();
    persistentWorld(storage).apply({
      add: [[0, 0, 0]],
      links: [{ face: topOf([0, 0, 0]), links: "left-right+bottom" }],
    });
    expect(reloadFrom(storage)).toLink(topOf([0, 0, 0]), "left-right+bottom");
  });

  it("skips malformed links but keeps the cubes", () => {
    const raw =
      '{"version":3,"cubes":[[0,0,0]],"links":[[0,0,0,"up","left-right"],[0,0,0,"+y","loop"]]}';
    expect(persistentWorld(storageWithRaw(raw))).toHaveNoLinks(topOf([0, 0, 0]));
  });

  it("reads links saved as track by version 2", () => {
    const raw = '{"version":2,"cubes":[[0,0,0]],"tracks":[[0,0,0,"+y","left-right+bottom"]]}';
    expect(persistentWorld(storageWithRaw(raw))).toLink(topOf([0, 0, 0]), "left-right+bottom");
  });

  it("reads version 2's crossing, which it called cross", () => {
    const raw = '{"version":2,"cubes":[[0,0,0]],"tracks":[[0,0,0,"+y","cross"]]}';
    expect(persistentWorld(storageWithRaw(raw))).toLink(topOf([0, 0, 0]), "bottom-top+left-right");
  });
});
