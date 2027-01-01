import { describe, expect, it } from "vitest";
import { cameraSession, fakeStorage, storageWithView, view } from "./test/helpers";

describe("loading the camera view", () => {
  it("restores a saved view", () => {
    expect(storageWithView(view(12, -4, 1.5))).toRestoreView(view(12, -4, 1.5));
  });

  it("restores the world's rotation", () => {
    expect(storageWithView(view(0, 0, 1, 3))).toRestoreView(view(0, 0, 1, 3));
  });

  it("treats saves from before rotation existed as unrotated", () => {
    expect(storageWithView('{"x":1,"z":2,"zoom":1}')).toRestoreView(view(1, 2, 1, 0));
  });

  it("restores a world flipped upside down", () => {
    expect(storageWithView(view(0, 0, 1, 1, true))).toRestoreView(view(0, 0, 1, 1, true));
  });

  it("treats saves from before flipping existed as the right way up", () => {
    expect(storageWithView('{"x":1,"z":2,"zoom":1,"turns":1}')).toRestoreView(view(1, 2, 1, 1));
  });

  it("restores how far a flip lifted the view off the ground", () => {
    expect(storageWithView('{"x":1,"y":2,"z":3,"zoom":1}')).toRestoreView({
      ...view(1, 3, 1),
      y: 2,
    });
  });

  it("restores no view when flipped isn't true or false", () => {
    expect(storageWithView('{"x":0,"z":0,"zoom":1,"flipped":1}')).toRestoreNoView();
  });

  it("wraps out-of-range rotations into 0–3", () => {
    expect(storageWithView(view(0, 0, 1, -1))).toRestoreView(view(0, 0, 1, 3));
  });

  it("restores no view when the rotation isn't a whole number of turns", () => {
    expect(storageWithView(view(0, 0, 1, 0.5))).toRestoreNoView();
  });

  it("restores no view when nothing is saved", () => {
    expect(fakeStorage()).toRestoreNoView();
  });

  it("restores no view from corrupt data", () => {
    expect(storageWithView("{oops")).toRestoreNoView();
  });

  it("restores no view when a field is missing", () => {
    expect(storageWithView('{"x":1,"zoom":2}')).toRestoreNoView();
  });

  it("restores no view when zoom isn't positive", () => {
    expect(storageWithView(view(0, 0, 0))).toRestoreNoView();
  });
});

describe("saving the camera view", () => {
  it("saves the first move straight away", () => {
    const { storage } = cameraSession()
      .moveTo(view(3, 3, 1))
      .tick();
    expect(storage).toRestoreView(view(3, 3, 1));
  });

  it("waits out the interval before saving again", () => {
    const { storage } = cameraSession()
      .tick()
      .moveTo(view(5, 5, 1))
      .wait(100)
      .tick();
    expect(storage).toRestoreView(view(0, 0, 1));
  });

  it("saves the latest view once the interval has passed", () => {
    const { storage } = cameraSession()
      .tick()
      .moveTo(view(5, 5, 1))
      .wait(250)
      .tick();
    expect(storage).toRestoreView(view(5, 5, 1));
  });

  it("saves immediately on flush, ignoring the interval", () => {
    const { storage } = cameraSession()
      .tick()
      .moveTo(view(7, 7, 2))
      .flush();
    expect(storage).toRestoreView(view(7, 7, 2));
  });

  it("doesn't write when the view hasn't changed", () => {
    const { storage } = cameraSession().tick().wait(1000).tick();
    expect(storage.writes).toBe(1);
  });
});
