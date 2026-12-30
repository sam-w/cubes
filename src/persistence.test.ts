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

  it("keeps track across a reload", () => {
    const storage = fakeStorage();
    persistentWorld(storage).apply({
      add: [[0, 0, 0]],
      tracks: [{ face: topOf([0, 0, 0]), piece: "cross" }],
    });
    expect(reloadFrom(storage)).toHaveTrack(topOf([0, 0, 0]), "cross");
  });

  it("skips malformed track but keeps the cubes", () => {
    const raw =
      '{"version":2,"cubes":[[0,0,0]],"tracks":[[0,0,0,"up","cross"],[0,0,0,"+y","loop"]]}';
    expect(persistentWorld(storageWithRaw(raw))).toHaveNoTrack(topOf([0, 0, 0]));
  });
});
